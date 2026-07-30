# Plan: Mark Ready / Ready for DM

## Data model
- `conversations` gains one column: `character_ready` jsonb, nullable at the column level (pre-existing rows), always populated per-username from Story creation onward — `{ "<username>": <bool> }`.

## Backend: `conversations.js`
- `POST /main-story` — insert values gain `characterReady: Object.fromEntries(users.map((u) => [u.username, false]))`, seeded alongside `characterHp`/`characterSp`.
- `POST /:id/new-chapter` — insert values gain `characterReady: Object.fromEntries(users.map((u) => [u.username, false]))` — a fresh `false`/`false` object, **not** `conversation.characterReady` (deliberately not carried over, unlike every other field in that same insert).
- New route, alongside `PATCH /:id/hp`/`/:id/sp`:
  ```js
  router.patch("/:id/ready", async (req, res) => {
    const { ready } = req.body ?? {};
    if (typeof ready !== "boolean") {
      return res.status(400).json({ error: "ready must be true or false" });
    }

    const [conversation] = await db
      .select({ isMainStory: conversations.isMainStory, characterReady: conversations.characterReady, storyId: conversations.storyId, createdAt: conversations.createdAt })
      .from(conversations)
      .where(eq(conversations.id, req.params.id));

    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    if (!conversation.isMainStory) {
      return res.status(400).json({ error: "Ready status is only supported for Main Story conversations" });
    }
    if (!(await assertActiveChapter(req.params.id, conversation, res))) return;

    const characterReady = { ...(conversation.characterReady ?? {}), [req.user.username]: ready };
    await db.update(conversations).set({ characterReady }).where(eq(conversations.id, req.params.id));
    publish(req.params.id, { type: "character-updated" });

    res.json({ characterReady });
  });
  ```
- `POST /:id/respond` — select gains `characterReady`... actually not needed for the read side (the route doesn't use the current value), but the final success-path `db.update(conversations).set({ lastMessageAt: saved.createdAt })` call gains `characterReady: Object.fromEntries(users.map((u) => [u.username, false]))` in the same `.set()` — resets both flags the moment a reply is saved. No separate `publish()` needed for this reset: the route already publishes `{ type: "created", message: saved }` right after, which already triggers `refreshConversations()` on every client with this conversation open (same mechanism Wound State live-sync relies on).

## Frontend: API client
- `client/src/api/conversations.js` — `saveCharacterReady(conversationId, ready)` → `PATCH /:id/ready`, mirroring `saveCharacterHp`/`saveCharacterSp`'s shape.

## Frontend: `App.jsx`
- Derives `myReady = selectedConversation?.characterReady?.[session.username]`, passed to `ChatView` as a new prop.
- Derives `partyReady = otherUsername && selectedConversation?.characterReady?.[otherUsername]`, passed to `RightPanel` → `Party` (alongside the existing `partyHp`, etc.).

## Frontend: `ChatView.jsx`
- New props: `myReady`, `onReadySaved` (wired to `refreshConversations`, same callback already passed as `onActivity` — reuse `onActivity` directly rather than adding a second identical prop).
- New handler:
  ```js
  async function handleToggleReady() {
    try {
      await saveCharacterReady(conversationId, !myReady);
      onActivity?.();
    } catch (err) {
      setNotice(err.message);
    }
  }
  ```
- The placeholder `<button type="button" className="ready-toggle" disabled>` becomes a real, enabled button:
  ```jsx
  <button
    type="button"
    className={`ready-toggle${myReady ? " active" : ""}`}
    onClick={handleToggleReady}
  >
    <span className={`ready-dot${myReady ? " active" : ""}`} />
    <span className={`ready-label${myReady ? " active" : ""}`}>{myReady ? "Ready for DM" : "Mark Ready"}</span>
  </button>
  ```
  No change to "Ask the DM" — same `onClick={handleAskDm}`/`disabled={!dmCanRespond || awaitingReply}` as before, untouched by this feature.
- No new SSE handling needed in `ChatView.jsx` — the reset-on-reply case rides the existing `"created"` handling, and the toggle case rides the existing `"character-updated"` handling (already wired for Wound State) — both already call `onActivity?.()`, which is what makes `myReady`/`partyReady` fresh on the next render via `App.jsx`'s prop derivation.

## Frontend: `Party.jsx`
- New prop: `ready` (boolean, the other player's current state).
- The placeholder's hardcoded `.party-ready-status` markup becomes data-driven:
  ```jsx
  <span className="party-ready-status">
    <span className={`party-ready-dot${ready ? " active" : ""}`} />
    <span className={`party-ready-label${ready ? " active" : ""}`}>{ready ? "Ready for DM" : "Still writing…"}</span>
  </span>
  ```

## Frontend: `RightPanel.jsx`
- Forwards a new `partyReady` prop straight through to `<Party>` as `ready`.

## CSS
None — `.ready-toggle`/`.ready-toggle.active`(needs adding, see below)/`.ready-dot`/`.ready-dot.active`/`.ready-label`/`.ready-label.active`/`.party-ready-dot`/`.party-ready-dot.active`/`.party-ready-label`/`.party-ready-label.active` already exist from [ready-status-placeholder.md](../ui/ready-status-placeholder.md). One gap found: the placeholder never defined an *active* look for `.ready-toggle` itself (the button's own border/background), only for its dot/label — needs a `.ready-toggle.active` rule (border/background matching the mockup's active state: `border-color: rgba(47,228,255,0.5)`, `background: rgba(47,228,255,0.1)`, `color: var(--accent-2)`, `box-shadow: 0 0 14px rgba(47,228,255,0.15)`) plus dropping the placeholder's hardcoded `cursor: not-allowed; opacity: 0.6;` (no longer disabled) in favor of a real `cursor: pointer` and a `:hover` treatment consistent with other buttons.

## Explicitly out of scope for this pass
- Any effect on "Ask the DM" — explicitly called out in the request as unaffected.
- Showing ready status for more than the two players in a conversation (this app only ever has two).
- Any server-side nudge/notification (e.g. sound, browser notification) when the other player marks ready — purely a visual signal.

## Structure
```
server/
  db/
    schema.js                   (edited: character_ready)
    migrations/                  (new migration)
  routes/
    conversations.js             (edited: seed on main-story/new-chapter, PATCH /:id/ready, reset in /:id/respond)
client/
  src/
    api/
      conversations.js           (edited: saveCharacterReady)
    App.jsx                        (edited: derives/passes myReady, partyReady)
    ChatView.jsx                    (edited: real toggle handler, enabled button)
    Party.jsx                       (edited: data-driven ready status)
    RightPanel.jsx                  (edited: forwards partyReady)
    App.css                         (edited: .ready-toggle.active)
```
