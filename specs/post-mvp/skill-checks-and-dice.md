# Spec: Skill Checks & Dice Roller (Post-MVP)

## Status
Superseded — see [player-dice-roller.md](../dice/player-dice-roller.md)

## Summary
Claude prompts players for skill checks at appropriate moments in the story. An in-app dice roller handles the roll, and the result is fed back into the narrative.

## High-Level Requirements
- [ ] Claude recognizes when a skill check is narratively appropriate and prompts for one
- [ ] Skill check prompt specifies the relevant skill and difficulty
- [ ] In-app dice roller (1d10 + skill modifier) resolves the check
- [ ] Roll result is submitted back to Claude to continue the narrative
- [ ] Both users can see the roll and its outcome

## Cyberpunk Red Dice Mechanics (Reference)
- Core roll: 1d10 + stat + skill vs. Difficulty Value (DV)
- Critical success: roll a 10, roll again and add
- Critical failure: roll a 1, roll again and subtract

## Decisions
- Resolved: Claude does **not** auto-roll on behalf of players — players always roll their own skill checks when prompted. Claude/NPCs rolling for themselves (e.g. opposed rolls) is handled separately by [npc-dice-roll.md](../mcp-server/npc-dice-roll.md), an MCP tool, not this feature.
- Frontend roller is deliberately simple: the player enters a single number (their precomputed stat+skill modifier) and it rolls 1d10 and adds it — not a full stat/skill-picker UI. Likely reuses the same 1d10-plus-modifier (and crit) math as the NPC roll tool, just exposed as a plain input instead of a tool call.

## Open Questions
Both resolved by [player-dice-roller.md](../dice/player-dice-roller.md): the roller lives in its own dedicated panel (not an overlay, not embedded in the chat UI), and rolls are just ordinary player messages, so they're logged in conversation history automatically.
