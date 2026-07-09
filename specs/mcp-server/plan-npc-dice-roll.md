# Plan: NPC Dice Roll

## Approach
Add a `roll_dice` tool to the existing MCP server ([mcp/server.js](../../mcp/server.js)), right alongside `list_lore_files`/`read_lore_file`. No new server, no changes to `server/lib/mcpClient.js` or the tool-use loop in `claude.js` — both are already generic over "whatever tools the MCP server exposes." Also update the DM system prompt so Claude actually reaches for this tool for NPC/enemy rolls instead of continuing to narrate a plausible-sounding number.

## Roll logic (`mcp/server.js`)
- `rollDie(sides)` — `node:crypto`'s `randomInt(1, sides + 1)`, not `Math.random()`.
- Classic skill-check shape (`numDice === 1 && sides === 10`): roll one d10. On a natural 10, keep rolling and *adding* while it keeps coming up 10 (exploding). On a natural 1, keep rolling and *subtracting* while it keeps coming up 1. Anything else is just that single roll. Tracks `critResult: "success" | "failure" | null`.
- Any other combination (`numDice`/`sides` pair): roll `numDice` dice of `sides`, sum them, `critResult: null` — no crit concept for damage-style rolls, per the spec's decision.
- Validate `sides` is 6 or 10 and `numDice >= 1`; return an MCP tool error otherwise (same `isError: true` pattern the lore tools already use).

## Output
- Total = dice total (with any crit exploding) + modifier.
- Summary string reflects the actual dice shape, e.g. `"Rolled 18! (1d10 (7) + 11)"`, `"Critical Success! Rolled 24! (1d10 (10) + 1d10 (6) + 8)"`, `"Rolled 15! (4d6 (2+5+3+1) + 4)"`. Modifier is omitted from the string when it's 0, and rendered as `- N` rather than `+ -N` when negative.
- Returned as `content: [{ type: "text", text: JSON.stringify({ total, summary, critResult }) }]` — same shape convention as the lore tools (plain text content the model reads and reasons over), no need for MCP's structured-output/`outputSchema` machinery given how small this is.

## System prompt update
`server/config/dm-system-prompt.txt` gets a new paragraph: when an NPC/enemy needs to roll (opposed checks, damage), call `roll_dice` instead of narrating a result — mirrors the existing paragraph that (still correctly) tells Claude *players* roll for themselves and report the result back.

## Explicitly out of scope
- Any frontend/UI change — this tool has no UI surface, exactly like the lore tools
- The player-facing roller (separate, already-noted future spec)
- A damage-specific crit/injury mechanic (open question in the spec, not resolved here)

## Structure
```
mcp/
  server.js                        (edited: + roll_dice tool)
server/
  config/
    dm-system-prompt.txt            (edited: when to call roll_dice)
```
