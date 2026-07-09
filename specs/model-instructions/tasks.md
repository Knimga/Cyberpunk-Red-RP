# Tasks: DM System Prompt

## Content
- [x] `server/config/dm-system-prompt.txt` — identity, tone, player agency, core mechanic, no-dice-roller-yet, OOC handling

## Backend
- [x] `server/lib/claude.js` — `loadSystemPrompt()` reads the txt file fresh on every call
- [x] `server/lib/claude.js` — `buildPlayerRoster()` builds a players line from `config/users.js`
- [x] `server/lib/claude.js` — `generateReply` uses the loaded prompt + roster instead of the old inline placeholder constant

## Verification
Confirmed via a throwaway test conversation (not your real one): asking the DM to open a fresh scene correctly knew there were exactly two players ("you both") with no invented name like the old placeholder's "Marcus". Test conversation and its messages were deleted afterward; your real conversation was untouched.
- [ ] Ask the DM to open a scene from an empty conversation — no invented player name, correctly aware of both real players
- [ ] Editing `dm-system-prompt.txt` and asking the DM again (no server restart) reflects the edit in the next reply — architecturally guaranteed (file is read fresh every call, no caching), not separately re-tested live
- [ ] A message attempting a risky/uncertain action prompts Claude to call for a check (naming a skill + DV) and narrate a roll outcome itself
- [ ] A message starting with "OOC:" gets a plain direct answer rather than being narrated in-fiction
