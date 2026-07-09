# Tech

## Stack
- Frontend: React
- Backend: Node.js + Express
- MCP server: Node.js (runs alongside/in-process with the backend)

## Hosting
- Render (public deployment)

## AI
- Model: `claude-sonnet-5` via the Anthropic API
- API key stored in a local `.env` file (gitignored) — never committed, even pre-deployment (unlike the temporary repo-committed access codes)
- Real MCP server (`@modelcontextprotocol/sdk`, `mcp/server.js`) exposing `list_lore_files`/`read_lore_file` (over `mcp/lore/*.txt`) and `roll_dice` (NPC/enemy rolls only — players roll their own) — linked to the backend in-process via `InMemoryTransport` (no subprocess, no network hop). `server/lib/claude.js` is the MCP client: it feeds the tool list to the Anthropic API and runs a tool-use loop when Claude calls one. See [lore-file-access.md](../specs/mcp-server/lore-file-access.md) and [npc-dice-roll.md](../specs/mcp-server/npc-dice-roll.md).
- Model instructions injected via system prompt (narration style, game rules, DM behavior, when to call `roll_dice`) — see [dm-system-prompt.md](../specs/model-instructions/dm-system-prompt.md)
- Prompt caching (`cache_control: { type: "ephemeral" }`) on the system prompt, tool definitions, and everything but the newest turn of message history — cuts the cost of resending the whole transcript on every "Ask the DM" call. Pure cost/latency optimization, no effect on output. See [prompt-caching.md](../specs/model-instructions/prompt-caching.md).

## Auth
- Two hardcoded user slots, each with a personal access code and a fixed username
- One user slot is flagged `isAdmin` in config, exposed on the session (`req.user.isAdmin`, and in the `/login`/`/me` responses) for gating admin-only actions — first use is conversation deletion
- For now: codes/usernames live in a config file committed to the repo (clearly commented as temporary — must move to Render environment variables before public deployment)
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

## Persistence
- Postgres (Render managed Postgres in prod; Docker container locally for dev)
- Accessed via Drizzle ORM (typed queries + migrations)
- Stores: conversations, messages, user/session state
- Lore `.txt` files remain flat files in the repo (read by the MCP server), not in the database
