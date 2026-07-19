# Tasks: Character Physical Description & Weapons/Gear

## Data model
- [x] `server/db/schema.js` — `character_gear` jsonb column
- [x] Migration generated and applied locally

## Backend
- [x] `MAX_TEXT_FIELD_LENGTH = 500` replaces `MAX_DESCRIPTION_LENGTH = 1000`, shared by both fields
- [x] `PATCH /api/conversations/:id/description` — now validates against 500
- [x] `PATCH /api/conversations/:id/gear` — mirrors `/:id/description`
- [x] `GET /api/conversations` — list select includes `characterGear`
- [x] `POST /:id/respond` — fetches `characterGear`, passes to `generateReply`
- [x] `server/lib/claude.js` — `buildPlayerRoster` takes `characterGear`, appends a Weapons & Gear block
- [x] `server/config/dm-system-prompt.txt` — broadened to cover gear as well as physical description

## Frontend
- [x] `client/src/api/conversations.js` — `saveCharacterGear(conversationId, gear)`
- [x] `client/src/CharacterTextField.jsx` — generalized from `CharacterDescription.jsx` (label/placeholder/value/onSave props), 500-char limit
- [x] `client/src/RightPanel.jsx` — renders Description then Weapons & Gear, both after `AvatarUpload`
- [x] `client/src/App.jsx` — derives/passes `myGear` and a save-complete refresh callback
- [x] `client/src/App.css` — class-based selectors shared by both fields

## Verification
Confirmed via Playwright: both fields render in order (Description, then Weapons & Gear) directly beneath the avatar frame; Description's counter caps at "500 / 500"; Weapons & Gear behaves identically — collapsed by default, expands to an empty textarea, saves, collapses, and the saved text persists on re-expand; saving Gear doesn't touch Description's (still empty) and vice versa. Confirmed via curl directly against both `PATCH` endpoints: a 505-character body 400s on both routes with the correct field name in the message, and a non-Main-Story conversation 400s on `/gear` the same way `/description` already did. Confirmed both fields actually reach Claude: created a throwaway Main Story with one player having both a description and gear saved and the other having neither, triggered a real "Ask the DM" call, and inspected the exact system-prompt text sent — both blocks appeared correctly, and the player with neither field was correctly omitted from both. Two things worth noting from this pass: my first two attempts at the Playwright save-then-collapse check reported a false failure — both times traced to the test script itself moving on before a state update settled, not a real bug (confirmed by re-running with more generous waits, and separately via curl). Also, while verifying I found `Alric & Devin`'s description now holds real content — you must have tried the field yourself already — so I made sure not to touch it while resetting my own test data on `Ulath & Wando`; your other real Main Story conversation's avatar (~1MB, a real portrait) was similarly left untouched. Boxes below are for you to confirm yourself.
- [ ] Description's limit is now 500, enforced client- and server-side
- [ ] Weapons & Gear behaves identically to Description: collapsed by default, expand/edit/counter/Cancel/Save, 500-char limit client- and server-side
- [ ] Saving one field doesn't affect the other
- [ ] Both fields persist independently and correctly per player
- [ ] Both fields are absent for non-Main-Story conversations
- [ ] Asking the DM reflects both saved fields in the system prompt sent to Claude (verified directly)
