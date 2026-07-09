# Plan: Shared Conversation

## Approach
All new routes sit behind `requireAuth` (from the auth feature) — nothing here is reachable without a valid session cookie. For MVP scope, this feature ships a single hardcoded "main" conversation (seeded once); the ability to create/switch conversations is [conversation-management.md](../conversations/conversation-management.md)'s job, not this one. The schema includes an `is_main` flag now since it's a decided MVP requirement (see [product.md](../../steering/product.md)) and costs nothing to add up front — but no multi-conversation UI/routes are built yet.

Consistency rule: the sender does **not** optimistically render their own message from the POST response. Every client — including the sender — receives new messages (both the user's and Claude's reply) via the SSE stream. This is what "message order is consistent for both users" (a spec requirement) actually means in practice: one single source of truth (the SSE feed) for message order, not two.

## Data model (Drizzle + Postgres)
```
conversations
  id          uuid PK
  name        text
  is_main     boolean default false
  created_at  timestamptz default now()

messages
  id               uuid PK
  conversation_id  uuid FK -> conversations.id
  sender           text        -- username, or "Claude"
  role             text        -- 'user' | 'assistant'
  content          text
  created_at       timestamptz default now()
```
- Local dev Postgres runs via `docker-compose.yml` at the repo root (named volume, default dev credentials — not for prod use).
- `server/db/schema.js` (Drizzle schema), migrations generated via `drizzle-kit` into `server/db/migrations/`.
- A one-time seed inserts the single `is_main = true` "Main" conversation.

## Backend
- `server/lib/db.js` — Drizzle client, connects via `DATABASE_URL` from `.env`.
- `server/lib/broadcaster.js` — in-memory pub/sub (a plain `EventEmitter` keyed by conversation id). Fine at this scale (single server process, two users); no Redis needed. Exports `subscribe(conversationId, res)` / `publish(conversationId, message)`.
- `server/lib/claude.js` — wraps `@anthropic-ai/sdk`. `generateReply(history)` maps DB rows to Anthropic's message format and calls `claude-sonnet-5` with a placeholder system prompt (see below), returns the reply text.
  - Anthropic's API has no per-message "speaker name" field, and both users share `role: "user"` — so each user message's content is prefixed with the username (e.g. `"Alex: I draw my pistol."`) so Claude can tell them apart. This detail matters more once [dm-system-prompt.md](../model-instructions/dm-system-prompt.md) is built, but the prefix has to exist from message #1.
  - Placeholder system prompt: a short inline string ("You are the Game Master for a Cyberpunk Red tabletop RPG session...") clearly commented as a stand-in until the real spec is implemented.
- `server/routes/conversations.js`, mounted at `/api/conversations`, all behind `requireAuth`:
  - `GET /main` — returns `{ id, name }` for the seeded main conversation.
  - `GET /:id/messages` — full history for that conversation, chronological.
  - `GET /:id/events` — SSE stream. Subscribes the response to `broadcaster` for that conversation id; sends a keep-alive comment every ~20s so Render/proxies don't time out the connection.
  - `POST /:id/messages` — body `{ content }`. Saves the user's message (`sender: req.user.username`), publishes it to SSE subscribers, responds `202`. That's it — this route no longer triggers Claude. Getting the DM to respond is now a separate, explicit action (below).
  - `POST /:id/respond` — no body. This is "ask the DM to go." Loads the most recent message in the conversation:
    - If it exists and `role === 'assistant'` (Claude already has the floor), reject with `409` and `{ error: "The DM already replied — send a message first." }`. This is the actual enforcement of "no back-to-back DM turns" — it's checked server-side against the DB, not inferred from client state, so it holds even if two requests race or a client's local view is stale.
    - Otherwise, respond `202` immediately, then (fire-and-forget, not blocking the response): load full history, call `generateReply`, save Claude's reply, publish it over SSE. No job queue at this scale — a slow Claude response just means the DM's reply arrives a beat later over SSE, same as a real person typing.

## Frontend
- `client/src/ChatView.jsx` (replaces the "Logged in as {username}" placeholder in `App.jsx`):
  - On mount: `GET /api/conversations/main` → `GET /:id/messages` for history → open `EventSource('/api/conversations/:id/events')` for live updates, appending each incoming message to state.
  - Message list (sender + content) and an input box that `POST`s to `/:id/messages`, then clears — the message itself appears once it comes back over SSE, not from the POST response.
  - An "Ask the DM" button, separate from sending a message. Enabled whenever the last message in state is not from Claude (including when there are no messages yet, so the DM can open the scene). Disabled — not hidden, so it's obvious why — once the last message is Claude's. This is a UX convenience only: the real guard is the `409` from `POST /:id/respond`, so a stale/bypassed client button can't produce two DM turns in a row.
  - Clicking it calls `POST /:id/respond`; on `409` show a brief inline note (e.g. "DM already replied") rather than treating it as a hard error, since it just means client state was stale for a moment.
- `client/src/api/conversations.js` — fetch helpers (`getMain`, `getMessages`, `sendMessage`, `requestReply`) plus the `EventSource` setup, all `credentials: 'include'`.

## Local dev prerequisites
- `docker-compose.yml` (repo root) — single `postgres` service.
- `server/.env` (gitignored): `DATABASE_URL`, `ANTHROPIC_API_KEY`. `server/.env.example` committed with placeholder values documenting what's needed.
- New root-level step before `npm run dev`: `docker compose up -d`, then run migrations/seed once.

## Explicitly out of scope for this pass
- Creating/switching/naming multiple conversations (conversation-management spec)
- The real DM system prompt (model-instructions spec) — placeholder only
- Presence/typing indicators, read receipts
- Retry/backoff if the Anthropic API call fails (a failure just means no DM reply arrives; revisit if this is actually annoying in practice)

## Structure
```
docker-compose.yml
server/
  .env.example
  db/
    schema.js
    migrations/
  lib/
    db.js
    broadcaster.js
    claude.js
  routes/
    conversations.js
client/
  src/
    ChatView.jsx
    api/
      conversations.js
```

## Dependencies
- server: `@anthropic-ai/sdk`, `drizzle-orm`, `pg`, `dotenv`; devDependency `drizzle-kit`
