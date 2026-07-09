# Plan: DM System Prompt

## Approach
Replace `claude.js`'s inline placeholder `SYSTEM_PROMPT` string with a real prompt loaded from a flat file, plus a dynamically-built player roster appended at request time. No other part of the request flow changes — `generateReply(history)` keeps the same signature.

## Content
`server/config/dm-system-prompt.txt` — plain text, not a template (no placeholders inside it; the player roster is appended in code, not interpolated into the file). Covers:
- Identity: you are the Game Master narrating a two-player Cyberpunk Red tabletop session, not a general-purpose assistant.
- Tone: gritty, cinematic, reactive — Night City noir. Keep responses tight; don't over-narrate.
- Player agency: react to what players actually did, introduce complications and NPCs, don't railroad toward a predetermined outcome.
- Core mechanic: 1d10 + stat + skill vs. a Difficulty Value; roll again and add on a natural 10 (crit success), roll again and subtract on a natural 1 (crit fail). Call for checks by naming the skill and DV when a player attempts something uncertain.
- No dice roller exists yet — narrate the roll and outcome yourself as part of the story.
- OOC messages: if a message clearly reads as out-of-character (e.g. starts with "OOC:", or is obviously a question about rules/logistics rather than an in-fiction action), answer it plainly and briefly, then return to narration on the next turn rather than forcing it into the scene.

## Backend
- `server/lib/claude.js`:
  - Remove the inline `SYSTEM_PROMPT` constant.
  - Add `loadSystemPrompt()`: reads `server/config/dm-system-prompt.txt` from disk on every call (cheap for a file this size; means edits apply immediately in dev with no restart, and keeps the loader stateless — no cache invalidation to think about).
  - Add `buildPlayerRoster()`: imports `users` from `server/config/users.js`, returns a line like `"The two players are Evan and Nick."`.
  - `generateReply(history)` now calls `client.messages.create({ system: `${loadSystemPrompt()}\n\n${buildPlayerRoster()}`, ... })` instead of the old constant.
- No route or schema changes — this is entirely internal to `claude.js`.

## Explicitly out of scope for this pass
- Per-conversation-type prompt variation (needs conversation-management first)
- Pulling lore/rules content in via MCP (needs the MCP server spec)
- Any UI affordance for marking a message OOC — relying on the model reading intent from phrasing for now

## Structure
```
server/
  config/
    dm-system-prompt.txt   (new)
  lib/
    claude.js               (edited: loadSystemPrompt, buildPlayerRoster)
```

## Dependencies
None new — uses Node's built-in `fs` to read the prompt file.
