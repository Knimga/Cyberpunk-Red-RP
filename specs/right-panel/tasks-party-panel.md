# Tasks: Party Panel

## Frontend
- [x] `client/src/App.jsx` — derive `otherUsername` and `partyCharacterName`/`partyCharacterDetails`/`partyAvatarUrl`/`partyDescription`/`partyGear`, pass to `RightPanel`
- [x] `client/src/RightPanel.jsx` — render `<Party>` (with surrounding `<hr>`s) between the character-identity block and the Dice Roller
- [x] `client/src/Party.jsx` — Party section: header, single clickable row, modal-open state
- [x] `client/src/PartyMemberModal.jsx` — landscape modal: name/level/role header, avatar, Description, Weapons & Gear, Okay button, click-outside-to-close
- [x] `client/src/App.css` — `.party-member` row styling (left-aligned, bold name, hover highlight, pointer cursor), `#party .section-header` (scoped off `#party strong` to fix the row-name/header collision), `.party-member-modal*` styling

## Verification
Confirmed via Playwright against real data (Evan viewing "Vidik & Null: The Nullining" → Chapter 3): Party header renders "Party" centered/bold matching the Dice Roller header; row renders "NULL - Level 1 Fixer" left-aligned with the name bold, on a single line; row shows a pointer cursor and a highlight background on hover; the section is absent on a non-Story conversation ("July 21, 2026"); clicking the row opens a 690×440 (landscape) modal with the name/level/role on one line top-left, a 250×300 avatar matching the right panel's own avatar frame dimensions, and Description/Weapons & Gear text under small headers; the modal closes both via the "Okay" button and via a click outside the panel. Boxes below are for you to confirm yourself.
- [ ] The Party row shows the other player's character in the exact format `[NAME] - Level [level] [role]`, name bold, row left-aligned
- [ ] The Party section is absent for a conversation with no other player's character data (non-Story conversations)
- [ ] Hovering the row shows a highlight and pointer cursor
- [ ] Clicking the row opens the modal; the modal is landscape-proportioned
- [ ] The modal's avatar matches the current user's own avatar frame size exactly (250×300)
- [ ] The modal shows Description and Weapons & Gear text matching what's actually saved for that character
- [ ] The modal closes via "Okay" and via clicking outside it
- [ ] This panel/modal never allows editing the other player's data

## Retrofit: other player's Wound State, live-updated
- [x] `client/src/woundState.js` (new) — `computeWoundState`/`woundStateColorClass` extracted from `HpTracker.jsx`
- [x] `client/src/HpTracker.jsx` — imports from `woundState.js` instead of defining locally; no behavior change
- [x] `client/src/App.jsx` — derives/passes `partyHp`
- [x] `client/src/RightPanel.jsx` — forwards `hp` to `Party`
- [x] `client/src/Party.jsx` — two-line left block (name, then level/role), right-aligned Wound State reusing `.wound-state`/color classes, blank when the other player's HP is still 0/0
- [x] `client/src/App.css` — `.party-member` becomes a flex row (`space-between`), new `.party-member-info`/`.party-member-level-role`, `.party-member .wound-state { margin: 0; }`
- [x] `server/routes/conversations.js` — `PATCH /:id/hp` publishes `{ type: "character-updated" }` after a successful save
- [x] `client/src/ChatView.jsx` — new `"character-updated"` early-return branch in the SSE handler, calling `onActivity?.()`

## Verification (Wound State retrofit)
Confirmed via Playwright with two separate browser contexts (Evan and Nick logged in independently, same disposable test story, deleted afterward — real stories untouched): Evan's Party row shows no Wound State while Nick is still at HP 0/0; Nick sets Max 20 / Current 20 on their own client, and Evan's Party row updates to "Healthy" (green) with zero action on Evan's side; Nick then drops Current to 5, and Evan's row updates to "Seriously Wounded" (orange) the same way; the name and level/role lines are both left-aligned at the same x-coordinate, the Wound State sits further right, and the row still opens `PartyMemberModal` on click. One environment note: mid-verification, port 5173 (normally the client dev server) turned out to be occupied by an unrelated local app, not the Cyberpunk Red client — cleared with your explicit approval, then a temporary client instance was started for this verification and shut down again afterward, per the standing dev-server rule. Your own client dev server is not currently running — start it yourself (`npm run dev` in `client/`) next time you want to use the app. Boxes below are for you to confirm yourself.
- [ ] The Party row now shows the name on one line and "Level X Role" smaller beneath it, both left-aligned
- [ ] The other player's Wound State appears right-aligned, colored the same as your own Wound State would be for the same reading
- [ ] Nothing appears on the right if the other player's HP is still at its 0/0 default
- [ ] With both players' clients open, changing your own HP in a way that changes your Wound State updates the *other* player's Party row within a second or two, with no action needed on their end (no refresh, no switching conversations)
- [ ] An HP edit that does *not* cross a Wound State threshold (e.g. 40/40 → 39/40, still Healthy) doesn't need to visibly change anything, but shouldn't error or break the live-update path either
- [ ] The Party row is still fully clickable (name, level/role, and Wound State all open the same modal) and the modal itself is unchanged (no Wound State shown there)
- [ ] Sending/receiving chat messages and "Ask the DM" still work normally — the new SSE event type doesn't interfere with existing message handling
