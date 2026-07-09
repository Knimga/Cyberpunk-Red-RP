# Spec: Skill Checks & Dice Roller (Post-MVP)

## Status
Future / Not Scoped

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

## Open Questions
- Who rolls when both users are involved? Both? The relevant character?
- Does the dice roller live in the chat UI or as a separate overlay?
- Should rolls be logged in the conversation history?
- Can Claude be configured to auto-roll on behalf of the players?
