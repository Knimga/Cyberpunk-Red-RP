# Tasks: Message Editing & Deletion

## Data model
- [ ] `server/db/schema.js` — `author_username`, `edited` columns
- [ ] Migration generated and applied locally
- [ ] Backfill: non-Main-Story conversations (`author_username = sender`)
- [ ] Backfill: Main Story conversations (one-off script, reverse-lookup via `characterNames`)

## Backend: shared check + routes
- [ ] `findModifiableMessage` helper — 404/403 cases (not found, GM message, not yours, locked)
- [ ] `PATCH /api/conversations/:id/messages/:messageId`
- [ ] `DELETE /api/conversations/:id/messages/:messageId`, recomputes `lastMessageAt` if needed

## Backend: envelope + author tracking
- [ ] All `publish()` call sites send `{ type, message }` (including the two pre-existing ones, now `type: "created"`)
- [ ] `insertUserMessage` takes and sets `authorUsername`; both call sites pass it
- [ ] `POST /` (create-with-first-message) sets `authorUsername`

## Frontend
- [ ] `client/src/api/conversations.js` — `editMessage`, `deleteMessage`, envelope-aware `subscribeToEvents`
- [ ] `client/src/App.jsx` — passes `isAdmin` to `ChatView`
- [ ] `client/src/ChatView.jsx` — SSE `created`/`updated`/`deleted` handling
- [ ] Hover-revealed edit/delete icons, shown only when permitted (own message or admin) and unlocked
- [ ] Inline edit interaction (textarea swap, Enter/blur/Escape)
- [ ] Delete via `window.confirm()`
- [ ] "(edited)" indicator
- [ ] CSS for hover actions, edit textarea, edited label

## Verification
- [ ] A user can edit/delete their own message when it's the most recent (no GM reply after it)
- [ ] A user cannot edit/delete the other player's message
- [ ] Admin can edit/delete either player's message
- [ ] No one can edit/delete a GM message
- [ ] Once the GM replies, the messages before that reply become locked for everyone, including the admin — verified via direct API call, not just the UI being hidden
- [ ] Editing updates content and shows "(edited)" for both users live via SSE
- [ ] Deleting removes the message for both users live via SSE, and updates sidebar recency / "Ask the DM" availability correctly if it was the last message
- [ ] Existing (pre-migration) messages in a regular conversation are editable/deletable by their original author after backfill
- [ ] Existing (pre-migration) messages in a Main Story conversation are editable/deletable by their original author after backfill
- [ ] A race case — requesting an edit at the same moment a GM reply lands — is rejected as locked, not applied
