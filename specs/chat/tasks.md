# Tasks: Shared Conversation

## Local infra
- [x] `docker-compose.yml` — Postgres service with a named volume
- [x] `server/.env.example` committed (`DATABASE_URL`, `ANTHROPIC_API_KEY` placeholders); real `server/.env` gitignored
- [x] `server` deps installed: `@anthropic-ai/sdk`, `drizzle-orm`, `pg`, `dotenv`, `drizzle-kit` (dev)

## Data model
- [x] `server/db/schema.js` — `conversations` and `messages` tables (Drizzle)
- [x] Migration generated and applied against local Docker Postgres
- [x] Seed script inserts the single `is_main = true` "Main" conversation

## Backend: infra libs
- [x] `server/lib/db.js` — Drizzle client wired to `DATABASE_URL`
- [x] `server/lib/broadcaster.js` — in-memory pub/sub keyed by conversation id
- [x] `server/lib/claude.js` — `generateReply(history)` using `@anthropic-ai/sdk`, model `claude-sonnet-5`, placeholder system prompt, username-prefixed content

## Backend: routes (all behind `requireAuth`)
- [x] `GET /api/conversations/main` — returns the seeded main conversation
- [x] `GET /api/conversations/:id/messages` — full chronological history
- [x] `GET /api/conversations/:id/events` — SSE stream with keep-alive pings
- [x] `POST /api/conversations/:id/messages` — saves + broadcasts user message, responds 202 (no longer triggers Claude)
- [x] `POST /api/conversations/:id/respond` — 409s if the last message is already from Claude; otherwise responds 202 and generates + saves + broadcasts Claude's reply

## Frontend
- [x] `client/src/api/conversations.js` — `getMain`, `getMessages`, `sendMessage`, `requestReply`, `EventSource` setup
- [x] `client/src/ChatView.jsx` — loads history, subscribes to SSE, renders message list + input + "Ask the DM" button (disabled when the last message is Claude's, handles the 409 case)
- [x] `client/src/App.jsx` — renders `ChatView` instead of the "Logged in as {username}" placeholder once authenticated

## Verification
Confirmed via curl end-to-end (login → post message → ask DM → real Claude reply saved+broadcast over SSE → repeat ask DM correctly 409s → unauthenticated requests 401). Test messages were cleared from the DB afterward. Browser-based checks below are for you to confirm:
- [x] Two browser sessions (different users) both see the same message history on load
- [x] A message sent by either user appears for both without a page refresh, and does **not** trigger a DM reply by itself
- [x] Clicking "Ask the DM" produces a reply addressing the right speaker(s) by username, using the full shared context
- [x] Clicking "Ask the DM" again immediately after (before sending a new message) shows the disabled-button state in the UI
- [x] Message order matches for both users, including Claude's replies
- [x] Refreshing mid-conversation reloads full history via the GET endpoint, then resumes live updates over SSE
