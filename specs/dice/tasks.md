# Tasks: Player Dice Roller

## Shared dice module
- [x] `mcp/dice.js` — `rollDie`, `rollSkillCheck`, `rollGeneric`, `formatModifier`, `formatDiceBreakdown` extracted, unchanged behavior
- [x] `mcp/server.js` — `roll_dice` tool imports from `dice.js` instead of defining inline; no behavior change

## Backend: shared helpers
- [x] `resolveSender(conversation, username)` extracted in `server/routes/conversations.js`
- [x] `insertUserMessage(conversationId, sender, content)` extracted; `POST /:id/messages` refactored to use it (same behavior)

## Backend: roll route
- [x] `ROLL_TYPES` map (label, dice shape, freeText required) for all 6 roll types
- [x] `POST /api/conversations/:id/roll` — validates rollType/modifier (0 is valid, presence-checked not truthy-checked)/freeText/numDice server-side
- [x] Rolls via shared dice module, builds the message string per the spec's format
- [x] Inserts via shared helpers (correct sender attribution, including Main Story character names)

## Frontend
- [x] `client/src/api/conversations.js` — `submitRoll(conversationId, payload)`
- [x] `client/src/DiceRoller.jsx` — roll-type select, modifier/free-text/d6-count inputs with correct conditional requirements, ROLL button gating
- [x] Form resets after a successful roll
- [x] `client/src/App.jsx` — renders `DiceRoller` as a third panel

## CSS
- [x] `#dice-roller` mirrors `#sidebar`'s width/height/padding, border on the opposite side

## Verification
Confirmed via curl (validation: invalid rollType, missing modifier, modifier=0 accepted, missing free text, missing numDice for Damage — all correctly 400/202; inspected the actual saved message content for Skill Check, Defense, and Damage rolls, all matching the spec's format exactly, including a crit success and modifier-0 omission) and Playwright (ROLL disabled with no conversation selected even with all fields filled, enables once a conversation exists, Defense (Melee) correctly hides the free-text field, Damage Roll shows the d6-count field, submitting posts the roll as a normal right-aligned player bubble, form fully resets afterward). Didn't specifically re-test `POST /:id/messages` post-refactor since its logic is unchanged (same insert/bump/publish, just extracted into a shared function) and it's exercised implicitly by every other conversation test already run. Test conversations/messages were cleaned up, including an orphaned empty conversation the test flow left behind (this app never normally has conversations with zero messages). Boxes below are for you to confirm yourself.
- [ ] Each roll type produces the correct message format (label, optional free-text parenthetical, ROLLED total, crit suffix when applicable, dice breakdown)
- [ ] Damage Roll uses d6 with the specified count; every other type is always 1d10
- [ ] Modifier of exactly 0 is accepted (not treated as missing) both client- and server-side
- [ ] ROLL stays disabled until all fields required for the selected type are filled; enables correctly per type (esp. Defense (Melee) not requiring free text)
- [ ] ROLL is disabled with no conversation selected
- [ ] Submitting posts the roll as an ordinary message (right sender/character-name attribution, visible to both users over SSE) and resets the form
- [ ] Hitting `POST /api/conversations/:id/roll` directly with a missing modifier, missing required free text, or invalid rollType 400s (server enforces regardless of client state)
- [ ] `POST /:id/messages` still behaves identically after the shared-helper refactor (no regression)
