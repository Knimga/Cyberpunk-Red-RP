# Tasks: Character HP

## Data model
- [ ] `server/db/schema.js` — `character_hp` jsonb column
- [ ] Migration generated and applied

## Backend
- [ ] `server/routes/conversations.js` — `POST /main-story` seeds `characterHp` to `{ current: 0, max: 0 }` for both players
- [ ] `server/routes/conversations.js` — `PATCH /:id/hp`: validates `isMainStory`, `assertActiveChapter`, merges partial `{ current?, max? }` onto the existing per-username value, validates `max` integer ≥1 and `current` integer ≤ `max`, self-only
- [ ] `server/routes/conversations.js` — `GET /` list select includes `characterHp`
- [ ] `server/routes/conversations.js` — `POST /:id/new-chapter` carries `characterHp` over to the new chapter
- [ ] `server/lib/claude.js` — `computeWoundState(current, max)` (four thresholds + `null` at `max === 0`)
- [ ] `server/lib/claude.js` — `buildPlayerRoster`/`generateReply` gain `characterHp`; wound states computed internally and appended via `formatFieldBlock`
- [ ] `server/routes/conversations.js` — `POST /:id/respond` passes stored `characterHp` through to `generateReply`

## Frontend
- [ ] `client/src/api/conversations.js` — `saveCharacterHp(conversationId, { current, max })`
- [ ] `client/src/HpTracker.jsx` — bar (proportional fill, neutral at 0/0), numbers (independently click-to-edit inline), Wound State label (hidden at 0/0), resets on `conversationId` change
- [ ] `client/src/RightPanel.jsx` — renders `HpTracker` right after `AvatarUpload`, before Description
- [ ] `client/src/App.jsx` — derives/passes `myHp` and a save-complete refresh callback
- [ ] `client/src/App.css` — `.hp-bar-track`, `.hp-bar-fill`, `.hp-numbers`, `.hp-number`, `.hp-number-input`, `.wound-state`

## Verification
Boxes below are for you to confirm yourself.
- [ ] A newly created Story shows HP as "0/0" with a neutral/empty bar and no Wound State label for both players
- [ ] Clicking Current or Max independently opens a small inline number input; Enter/blur saves, Escape cancels
- [ ] Setting Max to a real value (e.g. 40) and Current to 40 shows a full green bar, "40/40", "Healthy"
- [ ] Reducing Current below half of Max shows an orange bar and "Seriously Wounded"
- [ ] Reducing Current below 1 (including negative) shows a red bar and "Mortally Wounded"
- [ ] Setting Current above Max, a non-integer, or Max to 0/negative is rejected server-side (400) even if attempted directly against `PATCH /:id/hp`
- [ ] The HP section is absent for non-Story conversations
- [ ] The HP section is read-only (no editing) on a locked (non-active) chapter
- [ ] Starting a new chapter carries the outgoing chapter's HP values forward as the new chapter's starting values
- [ ] Asking the DM with a real (non-0/0) HP value set includes that player's Wound State in the DM's context, but never the raw HP numbers (verify via a direct look at the system prompt/roster text sent to Claude, not just the DM's narration)
- [ ] Asking the DM while HP is still 0/0 for a player adds no Wound State line for that player at all
- [ ] The Party panel/modal is unaffected — no HP or Wound State shown for the other player
