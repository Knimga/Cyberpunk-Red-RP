# Plan: Message Editing & Deletion

## Data model (`server/db/schema.js`)
`messages` gains two columns:
- `authorUsername: text("author_username")` — nullable (assistant/DM rows never set it). Always the real authenticated username for a `role: "user"` row, independent of `sender` (which is the *display* name — a character name in Main Story conversations).
- `edited: boolean("edited").notNull().default(false)` — set true on a successful edit.

**Backfill for existing messages**, since the new column starts `NULL` on every row that already exists:
- Non-Main-Story conversations: `authorUsername = sender` directly (they're already the same value there) — a plain SQL `UPDATE`.
- Main Story conversations: `sender` is a character name, so backfilling requires reverse-looking-up which username maps to that character name via the conversation's `characterNames` JSON — a small one-off Node script (same style as `server/db/seed.js`), not raw SQL.
- Without this, pre-existing messages would only be modifiable by the admin (author check would fail for everyone else) until a new message is sent — worth fixing properly rather than accepting, given there's real conversation history already in play.

## Backend: shared permission/lock check (`server/routes/conversations.js`)
One helper used by both the edit and delete routes:
```js
async function findModifiableMessage(conversationId, messageId, user) {
  // fetch the row (scoped to conversationId + messageId)
  // -> 404 if missing
  // -> 403 if role !== "user" ("GM messages can't be changed")
  // -> 403 if !user.isAdmin && authorUsername !== user.username ("not your message")
  // -> 403 if a role:"assistant" row exists in this conversation with a later createdAt ("locked")
  // -> otherwise return the row
}
```
This is the actual enforcement — evaluated fresh on every request, not trusted from client state. It also correctly resolves the race where a GM reply lands in the DB moments before an edit/delete request arrives: the request just gets rejected as locked, same as if the lock had already been visible client-side.

## Backend: routes
- `PATCH /api/conversations/:id/messages/:messageId` — body `{ content }`. Runs the shared check, validates non-blank content, updates `content` + `edited: true`, publishes `{ type: "updated", message: updatedRow }`.
- `DELETE /api/conversations/:id/messages/:messageId` — runs the shared check, deletes the row, publishes `{ type: "deleted", message: { id: messageId } }`. If the deleted row was the conversation's most recent message, recomputes `lastMessageAt` from the new max `createdAt` among what's left (or falls back to the conversation's own `createdAt` if none remain — a conversation can now legitimately end up empty, which isn't specially prevented).

## Backend: SSE protocol gains an envelope
Today `publish(conversationId, message)` sends a bare row and the client always appends it. Every publish call site changes to send `{ type: "created" | "updated" | "deleted", message }` — including the two *existing* call sites (`insertUserMessage`, and the assistant-reply insert in `/:id/respond`), which both become `{ type: "created", message: saved }`, so the whole protocol is uniform rather than only the new operations having a type.

## Backend: existing routes set `authorUsername`
- `insertUserMessage(conversationId, sender, authorUsername, content)` — gains a parameter, sets it on insert. Both call sites (`POST /:id/messages`, `POST /:id/roll`) pass `req.user.username`.
- `POST /` (create-conversation-with-first-message) sets it on that initial insert too.
- The assistant insert in `/:id/respond` doesn't set it (stays `null` — not applicable to the GM).

## Frontend: API client (`client/src/api/conversations.js`)
- `editMessage(conversationId, messageId, content)` → `PATCH .../messages/:messageId`
- `deleteMessage(conversationId, messageId)` → `DELETE .../messages/:messageId`
- `subscribeToEvents`'s callback now receives the `{ type, message }` envelope instead of a bare message — callers switch on `type`.

## Frontend: `ChatView.jsx`
- SSE handler branches on `type`: `"created"` appends (today's behavior, including the existing assistant-specific side effects — `awaitingReply`, `liveMessageIds`, `onActivity`); `"updated"` replaces the matching message by id; `"deleted"` filters it out by id. `dmCanRespond` and the sidebar's recency sort need no new code — both already derive reactively from the `messages` array/state, which a delete or edit already changes correctly.
- A message shows hover-revealed edit/delete icon buttons only when `m.role === "user" && (isAdmin || m.authorUsername === username) && not locked` (client-side mirror of the server check, for showing/hiding the UI — the server re-checks regardless, per the established "server is the enforcement boundary" pattern used everywhere else in this app). "Locked" client-side means: some message later in the current `messages` array has `role === "assistant"`.
- Edit: click the edit icon swaps that message's bubble for an inline `<textarea>` (pre-filled), matching the existing conversation-rename interaction — Enter/blur commits via `editMessage`, Escape cancels. No optimistic content update: after the PATCH succeeds, the component just exits edit mode locally; the actual content change arrives through the `"updated"` SSE event, consistent with how sending a message already works (SSE is the single source of truth, not the request's own response).
- Delete: `window.confirm()`, then `deleteMessage` — matches the existing "Delete Convo" pattern, no custom modal. Removal arrives via the `"deleted"` SSE event, same principle.
- A message with `edited: true` shows a small "(edited)" label near the sender name.
- `App.jsx` passes `isAdmin` down to `ChatView` (not currently passed — only `username` is today).

## Explicitly out of scope for this pass
- Edit history / viewing what a message said before an edit — only the current content and an "(edited)" flag
- Any regeneration or invalidation of an *existing* GM reply when something earlier changes (can't happen anyway — those earlier messages are locked the moment that reply exists)
- Bulk delete / multi-select

## Structure
```
server/
  db/
    schema.js                 (edited: author_username, edited columns)
    migrations/                 (new migration)
    backfill-author-username.js (new, one-off — Main Story reverse-lookup)
  lib/
    broadcaster.js              (no change — callers now pass an envelope)
  routes/
    conversations.js            (edited: findModifiableMessage, new PATCH/DELETE message routes, envelope on all publishes, authorUsername on inserts)
client/
  src/
    App.jsx                     (edited: passes isAdmin to ChatView)
    ChatView.jsx                 (edited: SSE envelope handling, edit/delete UI, locking)
    api/
      conversations.js           (edited: editMessage, deleteMessage, envelope-aware subscribeToEvents)
```
