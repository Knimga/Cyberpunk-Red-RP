# Tasks: Mark Ready / Ready for DM

## Data model
- [x] `server/db/schema.js` — `character_ready` jsonb column
- [x] Migration generated and applied

## Backend
- [x] `server/routes/conversations.js` — `POST /main-story` seeds `characterReady` false/false for both players
- [x] `server/routes/conversations.js` — `POST /:id/new-chapter` seeds a fresh `characterReady` false/false (not carried over)
- [x] `server/routes/conversations.js` — `GET /` list select includes `characterReady`
- [x] `server/routes/conversations.js` — `PATCH /:id/ready`: validates `ready` is boolean, `isMainStory`, `assertActiveChapter`, self-only, publishes `character-updated`
- [x] `server/routes/conversations.js` — `POST /:id/respond` resets both players' `characterReady` to false in the same update that sets `lastMessageAt` after a successful reply

## Frontend
- [x] `client/src/api/conversations.js` — `saveCharacterReady(conversationId, ready)`
- [x] `client/src/App.jsx` — derives/passes `myReady` (to `ChatView`) and `partyReady` (to `RightPanel`)
- [x] `client/src/ChatView.jsx` — `handleToggleReady`, enabled `.ready-toggle` button reflecting `myReady`, label switches "Mark Ready" / "Ready for DM" — "Ask the DM" itself untouched
- [x] `client/src/Party.jsx` — `ready` prop drives `.party-ready-dot`/`.party-ready-label` `.active` state and label text
- [x] `client/src/RightPanel.jsx` — forwards `partyReady` to `Party` as `ready`
- [x] `client/src/App.css` — `.ready-toggle.active` (border/background/color/glow, real `cursor: pointer` + hover)

## Verification
Confirmed via Playwright with two separate browser contexts (Evan and Nick, disposable test story, deleted afterward — real stories untouched): clicking "Mark Ready" flips it to the glowing cyan "Ready for DM" state and back; Nick's Party view of Evan updates live within a couple seconds with no refresh; Evan's own screen shows exactly one `.party-ready-status` element (for Nick, never himself); "Ask the DM" stayed enabled/disabled purely per its own existing `dmCanRespond`/`awaitingReply` logic throughout, unaffected by any ready toggling; after two real DM replies, `characterReady` was confirmed reset to `{Evan:false, Nick:false}` both directly via the API and visually on both sessions (fresh page load showed "Mark Ready" / "Still writing…" on both sides). Not exercised in this pass: a *new* chapter's reset (only the `/:id/respond` reset path was triggered; the new-chapter seed code mirrors the Story-creation seed exactly, same pattern already verified for HP/SP) and a direct rejection check against `PATCH /:id/ready` on a locked chapter. Boxes below are for you to confirm yourself.
- [ ] Clicking "Mark Ready" toggles it to "Ready for DM" (cyan, glowing dot); clicking again toggles back
- [ ] The other player (separate session, same conversation) sees the Party row's ready dot/label update live, within a couple seconds, no refresh needed
- [ ] A player never sees their own ready status reflected in the Party panel — only the other player's
- [ ] "Ask the DM" is completely unaffected — same enabled/disabled behavior regardless of either player's ready state
- [ ] Asking the DM and getting a reply resets both players' ready status back to "not ready" / "Still writing…" for both players, visible on both sessions
- [ ] A new Story starts with both players not ready
- [ ] Starting a new chapter starts both players not ready, even if one or both were marked ready in the outgoing chapter
- [ ] Toggling ready on a locked (inactive) chapter is rejected server-side (verify directly against `PATCH /:id/ready`, not just via the hidden UI)
