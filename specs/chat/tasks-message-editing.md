# Tasks: Message Editing & Deletion

## Data model
- [x] `server/db/schema.js` — `author_username`, `edited` columns
- [x] Migration generated and applied locally
- [x] Backfill: non-Main-Story conversations (`author_username = sender`)
- [x] Backfill: Main Story conversations (one-off script, reverse-lookup via `characterNames`)

## Backend: shared check + routes
- [x] `findModifiableMessage` helper — 404/403 cases (not found, GM message, not yours, locked)
- [x] `PATCH /api/conversations/:id/messages/:messageId`
- [x] `DELETE /api/conversations/:id/messages/:messageId`, recomputes `lastMessageAt` if needed

## Backend: envelope + author tracking
- [x] All `publish()` call sites send `{ type, message }` (including the two pre-existing ones, now `type: "created"`)
- [x] `insertUserMessage` takes and sets `authorUsername`; both call sites pass it
- [x] `POST /` (create-with-first-message) sets `authorUsername`

## Frontend
- [x] `client/src/api/conversations.js` — `editMessage`, `deleteMessage`, envelope-aware `subscribeToEvents`
- [x] `client/src/App.jsx` — passes `isAdmin` to `ChatView`
- [x] `client/src/ChatView.jsx` — SSE `created`/`updated`/`deleted` handling
- [x] Hover-revealed edit/delete icons, shown only when permitted (own message or admin) and unlocked
- [x] Inline edit interaction (textarea swap, Enter/blur/Escape)
- [x] Delete via `window.confirm()`
- [x] "(edited)" indicator
- [x] CSS for hover actions, edit textarea, edited label

## Verification
Confirmed via curl against real permission/lock scenarios (two logged-in sessions, one admin one not): a non-owner is blocked (403) from editing/deleting the other player's message; the admin can edit/delete either player's message; nobody can edit/delete a GM message (403, "GM messages can't be edited or deleted"); once a GM reply lands, editing an earlier message — including by the admin, including the original author — 403s as locked; editing a nonexistent message id 404s; deleting a conversation's most recent message correctly recomputes `lastMessageAt` back to the remaining latest message. Confirmed via Playwright: hover reveals the edit/delete icons (fades to full opacity, matching the app's other hover effects); editing swaps in a textarea, Enter commits, and the change lands via the `"updated"` SSE event (bubble text updates, "(edited)" label appears) rather than optimistically; Escape cancels without saving; delete removes the message via the `"deleted"` SSE event after `window.confirm()`. Also checked the pre-existing backfilled Main Story messages ("Ulath & Wando") directly — their hover icons are correctly absent because a GM reply already follows them in real history, confirming the lock check works on backfilled data too. All test conversations/messages created during verification were deleted afterward; no real conversation content was modified. Boxes below are for you to confirm yourself.
- [x] A user can edit/delete their own message when it's the most recent (no GM reply after it)
- [x] A user cannot edit/delete the other player's message
- [x] Admin can edit/delete either player's message
- [x] No one can edit/delete a GM message
- [x] Once the GM replies, the messages before that reply become locked for everyone, including the admin — verified via direct API call, not just the UI being hidden
- [x] Editing updates content and shows "(edited)" for both users live via SSE
- [x] Deleting removes the message for both users live via SSE, and updates sidebar recency / "Ask the DM" availability correctly if it was the last message
- [x] Existing (pre-migration) messages in a regular conversation are editable/deletable by their original author after backfill
- [x] Existing (pre-migration) messages in a Main Story conversation are editable/deletable by their original author after backfill
- [x] A race case — requesting an edit at the same moment a GM reply lands — is rejected as locked, not applied
