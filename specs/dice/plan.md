# Plan: Player Dice Roller

## Approach
Extract the dice arithmetic already built for [npc-dice-roll.md](../mcp-server/npc-dice-roll.md) into a shared module (`mcp/dice.js`) so both the MCP `roll_dice` tool and a new REST endpoint use identical roll/crit logic. The endpoint performs the roll server-side and inserts the formatted result as an ordinary message — reusing the exact insert/attribution/broadcast path `POST /:id/messages` already has, extracted into small shared helpers so nothing is duplicated. The frontend is a new always-visible right-side panel mirroring the sidebar.

## Shared dice module (`mcp/dice.js`, new)
Move `rollDie`, `rollSkillCheck`, `rollGeneric`, `formatModifier`, `formatDiceBreakdown` out of `mcp/server.js` into this new file, unchanged. `mcp/server.js`'s `roll_dice` tool imports from here instead of defining them inline — its own summary-string assembly (`"Critical Success! Rolled X! (...)"`) and MCP-specific input validation stay in `mcp/server.js`, since that wording is specific to the DM's tool-call context. The player-roll route (below) imports the same low-level pieces but assembles its own differently-worded/ordered message string, per the spec's Message Format section.

## Backend: shared message-insertion helpers (`server/routes/conversations.js`)
Extract two small helpers used today only by `POST /:id/messages`, so the new roll route doesn't duplicate them:
- `resolveSender(conversation, username)` — the existing `conversation?.isMainStory ? conversation.characterNames?.[username] ?? username : username` line.
- `insertUserMessage(conversationId, sender, content)` — insert the message row, bump `lastMessageAt`, `publish` over SSE. Returns the saved row. `POST /:id/messages` is refactored to call this too (behavior-preserving — same inserts, same response).

## Backend: roll route
`POST /api/conversations/:id/roll`, behind `requireAuth`, body `{ rollType, modifier, freeText, numDice }`:
- `ROLL_TYPES` map (server-side, the actual enforcement — not just trusting the frontend's disabled button) defines, per type: its message label, its dice shape, and whether `freeText` is required:
  ```
  SKILL_CHECK            "SKILL CHECK"             1d10   freeText required
  SKILL_CHECK_OPPOSING   "SKILL CHECK (OPPOSING)"  1d10   freeText required
  ATTACK_MELEE           "ATTACK ROLL (MELEE)"     1d10   freeText required
  ATTACK_RANGED          "ATTACK ROLL (RANGED)"    1d10   freeText required
  DAMAGE                 "DAMAGE ROLL"             Nd6    freeText required, numDice required
  DEFENSE_MELEE          "DEFENSE ROLL (MELEE)"    1d10   freeText NOT required
  ```
- Validates: `rollType` is a known key; `modifier` is present and an integer (checked with `typeof modifier === "number"`, *not* a truthy check — 0 is a valid, required modifier and must not be treated as "missing"); `freeText` non-blank when required; `numDice` a positive integer when `rollType === "DAMAGE"`.
- Rolls via the shared `mcp/dice.js` pieces (`1d10` for everything but Damage, which is `numDice` d6), builds the message string per the spec's format (label, optional `(freeText)`, `ROLLED {total}!`, optional ` CRITICAL!`/` CRITICAL FAILURE!`, then the same dice-breakdown/modifier suffix the NPC tool already produces).
- Resolves `sender` via the shared helper (so a roll in a Main Story conversation is attributed to the character name, same as typing) and inserts via the shared `insertUserMessage` helper.
- Responds `202`; the client relies on SSE for the message to actually appear, same as every other send path in this app — no optimistic render.

## Frontend
- `client/src/DiceRoller.jsx` (new): roll-type `<select>`, a modifier `<input type="number">` that starts empty (empty string, not `0` — so "must be typed even if it's 0" is just "the field must be non-empty," which a real `0` satisfies and an untouched field doesn't), a free-text `<input>` (hidden/disabled when `rollType === "DEFENSE_MELEE"`), a d6-count `<input type="number">` (only shown/required when `rollType === "DAMAGE"`), and the ROLL button.
  - `canRoll` mirrors the server's requirements: `rollType` chosen, `modifier` non-empty, `freeText` non-empty unless Defense (Melee), `numDice` a positive integer if Damage Roll, and `conversationId` set (nothing to roll into otherwise).
  - Submitting calls the new `submitRoll` API function, then clears all fields back to their initial empty state on success — matching the spec's "form resets after rolling."
- `client/src/api/conversations.js` — add `submitRoll(conversationId, payload)` → `POST /api/conversations/:id/roll`.
- `client/src/App.jsx` — renders `<DiceRoller conversationId={selectedConversationId} />` as a third panel inside `#layout`, after `ChatView`.

## CSS
New `#dice-roller` panel: same `width: 240px`, `height: 100vh`, `box-sizing: border-box`, padding as `#sidebar`, but `border-left` instead of `border-right` (it's the mirror, on the opposite edge). `ChatView`'s existing `flex: 1` + internally-centered `.chat-inner` needs no changes — it already just centers within whatever space is left between the two side panels.

## Explicitly out of scope
- Anything below the roller in the right panel (spec only places the roller "at the top" — nothing else specified yet)
- Editing/undoing a roll after it's posted
- Any character-sheet integration for auto-filling modifier (no character builder exists)

## Structure
```
mcp/
  dice.js                          (new — extracted from mcp/server.js)
  server.js                         (edited — imports from dice.js)
server/
  routes/
    conversations.js                 (edited — resolveSender/insertUserMessage helpers, new POST /:id/roll)
client/
  src/
    DiceRoller.jsx                    (new)
    App.jsx                           (edited — renders DiceRoller)
    api/
      conversations.js                (edited — submitRoll)
```
