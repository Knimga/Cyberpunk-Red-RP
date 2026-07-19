import { Router } from "express";
import { eq, asc, desc, count, and, gt } from "drizzle-orm";
import { db } from "../lib/db.js";
import { conversations, messages } from "../db/schema.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { users } from "../config/users.js";
import { subscribe, publish } from "../lib/broadcaster.js";
import { generateReply } from "../lib/claude.js";
import { rollSkillCheck, rollGeneric, formatModifier, formatDiceBreakdown } from "../../mcp/dice.js";

const router = Router();
const MAX_CONVERSATIONS = 50;

// Conversation ids currently generating a DM reply — closes the race where
// two "Ask the DM" requests arrive close together and both pass the "last
// message isn't already Claude's" check before either reply lands. Checked
// and added synchronously, before any `await`, so there's no window for a
// second request to slip through. In-memory is fine here for the same
// reason it's fine in broadcaster.js: single server process, two users.
const pendingReplies = new Set();

const ROLES = [
  "Rockerboy",
  "Solo",
  "Netrunner",
  "Tech",
  "Medtech",
  "Media",
  "Exec",
  "Lawman",
  "Fixer",
  "Nomad",
];

const MAX_AVATAR_BYTES = 3 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const AVATAR_DATA_URL_RE = new RegExp(`^data:(${ALLOWED_AVATAR_TYPES.join("|")});base64,(.+)$`);

const MAX_TEXT_FIELD_LENGTH = 500;

router.use(requireAuth);

function defaultConversationName() {
  return new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function capitalize(name) {
  const trimmed = name.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

async function assertUnderConversationCap(res) {
  const [{ value: conversationCount }] = await db.select({ value: count() }).from(conversations);
  if (conversationCount >= MAX_CONVERSATIONS) {
    res.status(400).json({
      error: `You've hit the ${MAX_CONVERSATIONS}-conversation limit. Delete an old conversation to make room.`,
    });
    return false;
  }
  return true;
}

// A conversation-scoped message is always attributed to the poster's
// character name in a Main Story conversation, or their username otherwise
// — shared by the plain send route and the dice-roll route below.
function resolveSender(conversation, username) {
  return conversation?.isMainStory ? (conversation.characterNames?.[username] ?? username) : username;
}

async function insertUserMessage(conversationId, sender, authorUsername, content) {
  const [saved] = await db
    .insert(messages)
    .values({ conversationId, sender, authorUsername, role: "user", content })
    .returning();

  await db.update(conversations).set({ lastMessageAt: saved.createdAt }).where(eq(conversations.id, conversationId));

  publish(conversationId, { type: "created", message: saved });
  return saved;
}

// Shared by the edit and delete message routes — the actual enforcement,
// re-evaluated fresh on every request rather than trusted from client state.
// Also correctly resolves the race where a GM reply lands in the DB moments
// before an edit/delete request arrives: the request just gets rejected as
// locked, same as if the lock had already been visible client-side.
async function findModifiableMessage(conversationId, messageId, user) {
  const [row] = await db
    .select()
    .from(messages)
    .where(and(eq(messages.id, messageId), eq(messages.conversationId, conversationId)));

  if (!row) {
    return { status: 404, error: "Message not found" };
  }
  if (row.role !== "user") {
    return { status: 403, error: "GM messages can't be edited or deleted" };
  }
  if (!user.isAdmin && row.authorUsername !== user.username) {
    return { status: 403, error: "You can only modify your own messages" };
  }

  const [laterReply] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(and(eq(messages.conversationId, conversationId), eq(messages.role, "assistant"), gt(messages.createdAt, row.createdAt)))
    .limit(1);
  if (laterReply) {
    return { status: 403, error: "This message is locked — the DM has already replied" };
  }

  return { row };
}

// Server-side source of truth for what a roll type needs and looks like —
// the frontend's disabled ROLL button is a convenience, this is the guard.
const ROLL_TYPES = {
  SKILL_CHECK: { label: "SKILL CHECK", sides: 10, requiresFreeText: true },
  SKILL_CHECK_OPPOSING: { label: "SKILL CHECK (OPPOSING)", sides: 10, requiresFreeText: true },
  ATTACK_MELEE: { label: "ATTACK ROLL (MELEE)", sides: 10, requiresFreeText: true },
  ATTACK_RANGED: { label: "ATTACK ROLL (RANGED)", sides: 10, requiresFreeText: true },
  DAMAGE: { label: "DAMAGE ROLL", sides: 6, requiresFreeText: true, requiresNumDice: true },
  DEFENSE_MELEE: { label: "DEFENSE ROLL (MELEE)", sides: 10, requiresFreeText: false },
};

router.get("/", async (req, res) => {
  const rows = await db
    .select({
      id: conversations.id,
      name: conversations.name,
      isMainStory: conversations.isMainStory,
      characterNames: conversations.characterNames,
      characterDetails: conversations.characterDetails,
      avatarImages: conversations.avatarImages,
      characterDescriptions: conversations.characterDescriptions,
      characterGear: conversations.characterGear,
      lastMessageAt: conversations.lastMessageAt,
    })
    .from(conversations)
    .orderBy(desc(conversations.lastMessageAt));
  res.json(rows);
});

router.post("/", async (req, res) => {
  const { content } = req.body ?? {};
  if (!content || typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ error: "Message content is required" });
  }

  if (!(await assertUnderConversationCap(res))) return;

  const now = new Date();
  const [conversation] = await db
    .insert(conversations)
    .values({ name: defaultConversationName(), lastMessageAt: now })
    .returning();

  await db.insert(messages).values({
    conversationId: conversation.id,
    sender: req.user.username,
    authorUsername: req.user.username,
    role: "user",
    content: content.trim(),
  });

  res.status(201).json({ id: conversation.id, name: conversation.name });
});

router.post("/main-story", async (req, res) => {
  const characterNames = req.body?.characterNames ?? {};
  const characterDetails = req.body?.characterDetails ?? {};

  const missingName = users.some((u) => !characterNames[u.username] || !String(characterNames[u.username]).trim());
  if (missingName) {
    return res.status(400).json({ error: "A character name is required for each player" });
  }

  const invalidDetails = users.some((u) => {
    const details = characterDetails[u.username] ?? {};
    const level = Number(details.level);
    return !ROLES.includes(details.role) || !Number.isInteger(level) || level < 1 || level > 20;
  });
  if (invalidDetails) {
    return res.status(400).json({ error: "A valid role and level (1-20) are required for each player" });
  }

  if (!(await assertUnderConversationCap(res))) return;

  const capitalized = Object.fromEntries(
    users.map((u) => [u.username, capitalize(String(characterNames[u.username]))]),
  );
  const name = users.map((u) => capitalized[u.username]).join(" & ");
  const details = Object.fromEntries(
    users.map((u) => [u.username, { role: characterDetails[u.username].role, level: Number(characterDetails[u.username].level) }]),
  );

  const [conversation] = await db
    .insert(conversations)
    .values({
      name,
      isMainStory: true,
      characterNames: capitalized,
      characterDetails: details,
      lastMessageAt: new Date(),
    })
    .returning();

  res.status(201).json({ id: conversation.id, name: conversation.name, isMainStory: true });
});

router.patch("/:id", async (req, res) => {
  const { name } = req.body ?? {};
  if (!name || typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Name is required" });
  }

  const [updated] = await db
    .update(conversations)
    .set({ name: name.trim() })
    .where(eq(conversations.id, req.params.id))
    .returning();

  if (!updated) {
    return res.status(404).json({ error: "Conversation not found" });
  }
  res.json({ id: updated.id, name: updated.name });
});

router.delete("/:id", async (req, res) => {
  if (!req.user.isAdmin) {
    return res.status(403).json({ error: "Only the admin can delete conversations" });
  }

  await db.transaction(async (tx) => {
    await tx.delete(messages).where(eq(messages.conversationId, req.params.id));
    await tx.delete(conversations).where(eq(conversations.id, req.params.id));
  });

  res.status(204).end();
});

router.get("/:id/messages", async (req, res) => {
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, req.params.id))
    .orderBy(asc(messages.createdAt));
  res.json(rows);
});

router.get("/:id/events", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.write(":\n\n");

  subscribe(req.params.id, res);

  const keepAlive = setInterval(() => res.write(":\n\n"), 20000);
  req.on("close", () => clearInterval(keepAlive));
});

router.post("/:id/messages", async (req, res) => {
  const { content } = req.body ?? {};
  if (!content || typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ error: "Message content is required" });
  }

  const [conversation] = await db
    .select({ isMainStory: conversations.isMainStory, characterNames: conversations.characterNames })
    .from(conversations)
    .where(eq(conversations.id, req.params.id));

  const sender = resolveSender(conversation, req.user.username);
  await insertUserMessage(req.params.id, sender, req.user.username, content.trim());

  res.status(202).json({ status: "sent" });
});

router.post("/:id/avatar", async (req, res) => {
  const { image } = req.body ?? {};

  const [conversation] = await db
    .select({ isMainStory: conversations.isMainStory, avatarImages: conversations.avatarImages })
    .from(conversations)
    .where(eq(conversations.id, req.params.id));

  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }
  if (!conversation.isMainStory) {
    return res.status(400).json({ error: "Avatars are only supported for Main Story conversations" });
  }

  const match = typeof image === "string" ? image.match(AVATAR_DATA_URL_RE) : null;
  if (!match) {
    return res.status(400).json({ error: "Image must be a PNG, JPEG, GIF, or WEBP" });
  }

  const byteLength = Buffer.byteLength(match[2], "base64");
  if (byteLength > MAX_AVATAR_BYTES) {
    return res.status(400).json({ error: "Image must be 3MB or smaller" });
  }

  const avatarImages = { ...(conversation.avatarImages ?? {}), [req.user.username]: image };

  await db.update(conversations).set({ avatarImages }).where(eq(conversations.id, req.params.id));

  res.json({ avatarImages });
});

router.patch("/:id/description", async (req, res) => {
  const { description } = req.body ?? {};

  const [conversation] = await db
    .select({ isMainStory: conversations.isMainStory, characterDescriptions: conversations.characterDescriptions })
    .from(conversations)
    .where(eq(conversations.id, req.params.id));

  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }
  if (!conversation.isMainStory) {
    return res.status(400).json({ error: "Character descriptions are only supported for Main Story conversations" });
  }
  if (typeof description !== "string") {
    return res.status(400).json({ error: "Description must be text" });
  }

  const trimmed = description.trim();
  if (trimmed.length > MAX_TEXT_FIELD_LENGTH) {
    return res.status(400).json({ error: `Description must be ${MAX_TEXT_FIELD_LENGTH} characters or fewer` });
  }

  const characterDescriptions = { ...(conversation.characterDescriptions ?? {}), [req.user.username]: trimmed };

  await db.update(conversations).set({ characterDescriptions }).where(eq(conversations.id, req.params.id));

  res.json({ characterDescriptions });
});

router.patch("/:id/gear", async (req, res) => {
  const { gear } = req.body ?? {};

  const [conversation] = await db
    .select({ isMainStory: conversations.isMainStory, characterGear: conversations.characterGear })
    .from(conversations)
    .where(eq(conversations.id, req.params.id));

  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }
  if (!conversation.isMainStory) {
    return res.status(400).json({ error: "Weapons & Gear is only supported for Main Story conversations" });
  }
  if (typeof gear !== "string") {
    return res.status(400).json({ error: "Weapons & Gear must be text" });
  }

  const trimmed = gear.trim();
  if (trimmed.length > MAX_TEXT_FIELD_LENGTH) {
    return res.status(400).json({ error: `Weapons & Gear must be ${MAX_TEXT_FIELD_LENGTH} characters or fewer` });
  }

  const characterGear = { ...(conversation.characterGear ?? {}), [req.user.username]: trimmed };

  await db.update(conversations).set({ characterGear }).where(eq(conversations.id, req.params.id));

  res.json({ characterGear });
});

router.post("/:id/roll", async (req, res) => {
  const { rollType, modifier, freeText, numDice } = req.body ?? {};

  const rollDef = ROLL_TYPES[rollType];
  if (!rollDef) {
    return res.status(400).json({ error: "Invalid roll type" });
  }
  if (typeof modifier !== "number" || !Number.isInteger(modifier)) {
    return res.status(400).json({ error: "A modifier is required" });
  }
  if (rollDef.requiresFreeText && (typeof freeText !== "string" || !freeText.trim())) {
    return res.status(400).json({ error: "This roll requires a weapon/skill description" });
  }
  if (rollDef.requiresNumDice && (typeof numDice !== "number" || !Number.isInteger(numDice) || numDice < 1)) {
    return res.status(400).json({ error: "Number of d6 is required for a damage roll" });
  }

  const effectiveNumDice = rollDef.requiresNumDice ? numDice : 1;
  const isSkillCheckShape = effectiveNumDice === 1 && rollDef.sides === 10;
  const { rolls, diceTotal, critResult } = isSkillCheckShape
    ? rollSkillCheck()
    : rollGeneric(effectiveNumDice, rollDef.sides);
  const total = diceTotal + modifier;

  const critSuffix = critResult === "success" ? " CRITICAL SUCCESS!" : critResult === "failure" ? " CRITICAL FAILURE!" : "";
  const freeTextPart = rollDef.requiresFreeText ? ` (${freeText.trim()})` : "";
  const breakdown = formatDiceBreakdown(rolls, rollDef.sides, critResult);
  const content = `${rollDef.label}${freeTextPart} - ROLLED ${total}!${critSuffix} (${breakdown}${formatModifier(modifier)})`;

  const [conversation] = await db
    .select({ isMainStory: conversations.isMainStory, characterNames: conversations.characterNames })
    .from(conversations)
    .where(eq(conversations.id, req.params.id));

  const sender = resolveSender(conversation, req.user.username);
  await insertUserMessage(req.params.id, sender, req.user.username, content);

  res.status(202).json({ status: "sent" });
});

router.patch("/:id/messages/:messageId", async (req, res) => {
  const { content } = req.body ?? {};
  if (!content || typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ error: "Message content is required" });
  }

  const result = await findModifiableMessage(req.params.id, req.params.messageId, req.user);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  const [updated] = await db
    .update(messages)
    .set({ content: content.trim(), edited: true })
    .where(eq(messages.id, req.params.messageId))
    .returning();

  publish(req.params.id, { type: "updated", message: updated });

  res.json(updated);
});

router.delete("/:id/messages/:messageId", async (req, res) => {
  const result = await findModifiableMessage(req.params.id, req.params.messageId, req.user);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  await db.delete(messages).where(eq(messages.id, req.params.messageId));

  const [latest] = await db
    .select({ createdAt: messages.createdAt })
    .from(messages)
    .where(eq(messages.conversationId, req.params.id))
    .orderBy(desc(messages.createdAt))
    .limit(1);

  const [conversation] = await db
    .select({ createdAt: conversations.createdAt })
    .from(conversations)
    .where(eq(conversations.id, req.params.id));

  await db
    .update(conversations)
    .set({ lastMessageAt: latest?.createdAt ?? conversation.createdAt })
    .where(eq(conversations.id, req.params.id));

  publish(req.params.id, { type: "deleted", message: { id: req.params.messageId } });

  res.status(204).end();
});

router.post("/:id/respond", async (req, res) => {
  const conversationId = req.params.id;

  const [lastMessage] = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(1);

  if (lastMessage?.role === "assistant") {
    return res.status(409).json({ error: "The DM already replied — send a message first." });
  }
  if (pendingReplies.has(conversationId)) {
    return res.status(409).json({ error: "The DM is already replying — hang tight." });
  }
  pendingReplies.add(conversationId);

  res.status(202).json({ status: "generating" });
  publish(conversationId, { type: "generating" });

  try {
    const [conversation] = await db
      .select({
        characterNames: conversations.characterNames,
        characterDetails: conversations.characterDetails,
        characterDescriptions: conversations.characterDescriptions,
        characterGear: conversations.characterGear,
      })
      .from(conversations)
      .where(eq(conversations.id, conversationId));

    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));

    const replyText = await generateReply(
      history,
      conversation?.characterNames ?? null,
      conversation?.characterDetails ?? null,
      conversation?.characterDescriptions ?? null,
      conversation?.characterGear ?? null,
    );

    const [saved] = await db
      .insert(messages)
      .values({
        conversationId,
        sender: "DM",
        role: "assistant",
        content: replyText,
      })
      .returning();

    await db
      .update(conversations)
      .set({ lastMessageAt: saved.createdAt })
      .where(eq(conversations.id, conversationId));

    publish(conversationId, { type: "created", message: saved });
  } catch (err) {
    console.error("Failed to generate DM reply:", err);
    publish(conversationId, { type: "failed" });
  } finally {
    pendingReplies.delete(conversationId);
  }
});

export default router;
