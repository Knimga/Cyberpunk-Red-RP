import { Router } from "express";
import { eq, asc, desc, count } from "drizzle-orm";
import { db } from "../lib/db.js";
import { conversations, messages } from "../db/schema.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { users } from "../config/users.js";
import { subscribe, publish } from "../lib/broadcaster.js";
import { generateReply } from "../lib/claude.js";

const router = Router();
const MAX_CONVERSATIONS = 50;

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

router.get("/", async (req, res) => {
  const rows = await db
    .select({
      id: conversations.id,
      name: conversations.name,
      isMainStory: conversations.isMainStory,
      characterNames: conversations.characterNames,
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
    role: "user",
    content: content.trim(),
  });

  res.status(201).json({ id: conversation.id, name: conversation.name });
});

router.post("/main-story", async (req, res) => {
  const characterNames = req.body?.characterNames ?? {};

  const missing = users.some((u) => !characterNames[u.username] || !String(characterNames[u.username]).trim());
  if (missing) {
    return res.status(400).json({ error: "A character name is required for each player" });
  }

  if (!(await assertUnderConversationCap(res))) return;

  const capitalized = Object.fromEntries(
    users.map((u) => [u.username, capitalize(String(characterNames[u.username]))]),
  );
  const name = users.map((u) => capitalized[u.username]).join(" & ");

  const [conversation] = await db
    .insert(conversations)
    .values({ name, isMainStory: true, characterNames: capitalized, lastMessageAt: new Date() })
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

  const sender = conversation?.isMainStory
    ? conversation.characterNames?.[req.user.username] ?? req.user.username
    : req.user.username;

  const [saved] = await db
    .insert(messages)
    .values({
      conversationId: req.params.id,
      sender,
      role: "user",
      content: content.trim(),
    })
    .returning();

  await db
    .update(conversations)
    .set({ lastMessageAt: saved.createdAt })
    .where(eq(conversations.id, req.params.id));

  publish(req.params.id, saved);
  res.status(202).json({ status: "sent" });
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

  res.status(202).json({ status: "generating" });

  try {
    const [conversation] = await db
      .select({ characterNames: conversations.characterNames })
      .from(conversations)
      .where(eq(conversations.id, conversationId));

    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));

    const replyText = await generateReply(history, conversation?.characterNames ?? null);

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

    publish(conversationId, saved);
  } catch (err) {
    console.error("Failed to generate DM reply:", err);
  }
});

export default router;
