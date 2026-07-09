# Tasks: NPC Dice Roll

## MCP server
- [x] `mcp/server.js` — `roll_dice` tool: `numDice`, `sides` (6 or 10), `modifier` inputs
- [x] Skill-check shape (`1d10`) explodes on natural 10 (add) / natural 1 (subtract); other shapes just sum
- [x] Validates `sides` ∈ {6, 10} and `numDice >= 1`, MCP error otherwise
- [x] Returns `{ total, summary, critResult }` as JSON text content

## System prompt
- [x] `server/config/dm-system-prompt.txt` — instructs Claude to call `roll_dice` for NPC/enemy rolls instead of narrating a result

## Verification
Confirmed directly (no UI surface, same as the lore tools). Ran 200 rolls of `1d10+5` and hit plain, crit-success, and crit-failure outcomes, checking bounds each time; `4d6+4` summed correctly with `critResult: null`; negative/zero modifier formatting checked (`- 2`, and omitted entirely for 0); `sides: 8` correctly rejected (by zod's own schema validation, before even reaching the handler's own belt-and-suspenders check). End-to-end: asked the DM to resolve an NPC attack via a raw API trace (not just the wrapped `generateReply`) and confirmed `roll_dice` was actually called with the right inputs, and the narrated number matched the tool's real result exactly (`total: 19` → "a total of **19**"); it also correctly left the player's own defense roll to the player. A normal turn with no NPC roll involved was unaffected. Temp test scripts were removed afterward. Boxes below are for you to confirm yourself.
- [x] `1d10` + modifier, no crit: total and summary match hand-computed expectation
- [ ] Natural 10 explodes and adds; natural 1 explodes and subtracts; `critResult` reflects it
- [x] `4d6` + modifier: summed correctly, `critResult` is `null`, summary shows all four individual rolls
- [ ] Invalid `sides` (e.g. 8) is rejected
- [ ] Asking the DM to have an NPC attack/roll in an opposed scenario results in Claude calling `roll_dice` and narrating around the real result, not inventing one
- [x] A normal DM turn that doesn't involve an NPC roll is unaffected
