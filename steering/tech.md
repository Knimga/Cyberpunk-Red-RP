# Tech

## Stack
- Frontend: React
- Backend: Node.js + Express
- MCP server: Node.js (runs alongside/in-process with the backend)

## Hosting
- Render (public deployment), as a single Web Service — Express serves both the API and the built React frontend (`client/dist`) from the same origin, avoiding CORS/cross-site-cookie complexity entirely. See [render-hosting.md](../specs/deployment/render-hosting.md).
- All required env vars are validated at server startup — missing one exits with a clear error rather than degrading silently (e.g. a missing `SESSION_SECRET` would otherwise produce forgeable session cookies instead of an obvious failure)

## AI
- Model: `claude-sonnet-5` via the Anthropic API
- API key stored in a local `.env` file (gitignored) — never committed, even pre-deployment (unlike the temporary repo-committed access codes)
- Real MCP server (`@modelcontextprotocol/sdk`, `mcp/server.js`) exposing `list_lore_files`/`read_lore_file` (over `mcp/lore/*.txt`) and `roll_dice` (NPC/enemy rolls only — players roll their own) — linked to the backend in-process via `InMemoryTransport` (no subprocess, no network hop). `server/lib/claude.js` is the MCP client: it feeds the tool list to the Anthropic API and runs a tool-use loop when Claude calls one. See [lore-file-access.md](../specs/mcp-server/lore-file-access.md) and [npc-dice-roll.md](../specs/mcp-server/npc-dice-roll.md).
- Model instructions injected via system prompt (narration style, game rules, DM behavior, when to call `roll_dice`) — see [dm-system-prompt.md](../specs/model-instructions/dm-system-prompt.md)
- Prompt caching (`cache_control: { type: "ephemeral" }`) on the system prompt, tool definitions, and everything but the newest turn of message history — cuts the cost of resending the whole transcript on every "Ask the DM" call. Pure cost/latency optimization, no effect on output. See [prompt-caching.md](../specs/model-instructions/prompt-caching.md).

## Auth
- Two hardcoded user slots, each with a personal access code and a fixed username
- One user slot is flagged `isAdmin` in config, exposed on the session (`req.user.isAdmin`, and in the `/login`/`/me` responses) for gating admin-only actions — first use is conversation deletion
- Codes/usernames/admin flags and the session-signing secret are sourced from environment variables (`USER_A_CODE`/`USER_A_USERNAME`/`USER_A_ADMIN`, `USER_B_*`, `SESSION_SECRET`) — no longer hardcoded in the repo. See `server/.env.example`.
- Session persists across page refresh via a signed session cookie
- No user registration or account system at MVP

## Conversations
- Sidebar-listed conversations, sorted by most recent activity — no conversation selected on page load; sending a message with none selected creates one (named with today's date). See [conversation-management.md](../specs/conversations/conversation-management.md).
- A pinned/visually-distinct "main" RP conversation is deferred (not built) — see that spec's Decisions
- Cap of 50 conversations; hitting it blocks creating a new one until an old one is deleted (admin-only)
- Shared conversation state: both users see the same message history within a conversation; the *set* of conversations is shared, but which one is selected is local per-browser-session state, not synced live between users
- Real-time message syncing via Server-Sent Events (SSE): server pushes new messages to clients; clients send new messages via regular HTTP POST
- Claude never responds automatically — either user must explicitly ask for the DM's turn, and that request is rejected if the last message is already from Claude (no back-to-back DM turns)
- A right-side dice-roller panel (mirroring the sidebar) lets a player build and submit a roll, which posts as an ordinary message via `POST /:id/roll` — same dice/crit math as the NPC `roll_dice` MCP tool (shared in `mcp/dice.js`), same message-insertion path as typing (shared `resolveSender`/`insertUserMessage` helpers). See [player-dice-roller.md](../specs/dice/player-dice-roller.md).
- The right panel (`RightPanel.jsx`) is a column of stacked sections separated by `<hr>`s, per [product.md](product.md)'s UI Layout convention. When a Main Story conversation is selected, the current user's character name renders as a centered header at the top, above an `<hr>`, above the dice roller; hidden entirely for non-Main-Story conversations (derived from the already-computed `characterNames[username]`, same value `ChatView` uses).
- Main Story creation also locks in a Role (one of the ten fixed Cyberpunk Red roles) and a Level (1-20) per player, stored in a separate `character_details` jsonb column (`{ username: { role, level } }`) alongside `character_names` — same locked-forever lifecycle, kept in its own column so name-only read paths are untouched. Displayed as "Level {level} {role}" in small gray italics under the character name header. See [character-role-level.md](../specs/conversations/character-role-level.md).
- Each Main Story player can also upload a character avatar, shown in a fixed 250×300 frame between the name header and the Role/Level line — unlike name/role/level, this is optional and replaceable at any time, not locked at creation. Stored as a base64 data URL directly in a mutable `avatar_images` jsonb column (`{ username: dataUrl }`) rather than on disk, since Render's Web Service filesystem doesn't survive a redeploy and there's no object storage configured; `express.json()`'s body limit is raised to `5mb` to fit one (max 3MB per image, enforced both client- and server-side). The image is centered and clipped to the frame with no scaling in either direction. See [character-avatar.md](../specs/conversations/character-avatar.md).

## Persistence
- Postgres (Render managed Postgres in prod; Docker container locally for dev)
- Accessed via Drizzle ORM (typed queries + migrations)
- Stores: conversations, messages, user/session state
- Lore `.txt` files remain flat files in the repo (read by the MCP server), not in the database
