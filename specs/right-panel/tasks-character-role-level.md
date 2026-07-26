# Tasks: Character Role & Level

## Data model
- [ ] `server/db/schema.js` — `character_details` jsonb column
- [ ] Migration generated and applied

## Backend
- [ ] `ROLES` constant added to `server/routes/conversations.js`
- [ ] `POST /api/conversations/main-story` — validates role (in `ROLES`) and level (integer 1-20) for both players, 400s otherwise; stores `character_details`
- [ ] `GET /api/conversations` — list select includes `characterDetails`

## Frontend
- [ ] `client/src/api/conversations.js` — `createMainStory` sends `characterDetails`
- [ ] `client/src/NewMainStoryModal.jsx` — Role select + Level number input per player, submit blocked until valid
- [ ] `client/src/App.jsx` — derives and passes `myCharacterDetails` to `RightPanel`
- [ ] `client/src/RightPanel.jsx` — renders "Level {level} {role}" beneath the character name header
- [ ] `client/src/App.css` — small gray italic styling for the role/level line

## Backfill
- [ ] Existing Main Story conversations updated with non-null placeholder `character_details`

## Verification
Confirmed via Playwright (form validation: Begin stays disabled until name+role+level are all valid for both players, rejects level 25; new conversation shows the correct "Level N Role" line for the creating user immediately after settling; existing "Ulath & Wando" shows the backfilled "Level 3 Solo") and curl directly against `POST /api/conversations/main-story` (missing role/level, an invalid role string, and an out-of-range level all 400 with the same message, independent of client-side gating). Test conversations created during verification were deleted afterward. Boxes below are for you to confirm yourself.
- [ ] Creating a Main Story without picking a role or entering a level is blocked
- [ ] Entering a level outside 1-20 (or non-numeric) is blocked client-side; hitting the endpoint directly with an out-of-range level 400s
- [ ] A newly created Main Story shows the correct "Level N Role" line for each player under their own character name
- [ ] The role/level line is absent for regular (non-Main-Story) conversations
- [ ] The two pre-existing Main Story conversations show non-null backfilled values
- [ ] Styling matches: small, gray, italic, centered beneath the name header, above the existing hr
