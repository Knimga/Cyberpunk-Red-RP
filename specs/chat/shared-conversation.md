# Spec: Shared Conversation

## Status
Implemented

## Summary
Both users participate in the same conversation with Claude. Messages sent by either user are visible to both in real time.

## Requirements
- [x] Both users see the same message history
- [x] Messages are attributed to their sender by username (not "User A"/"User B"), or to Claude/DM
- [x] New messages appear for both users without requiring a page refresh
- [x] Claude's responses are generated in response to the full shared context
- [x] Message order is consistent for both users
- [x] Claude does not respond automatically after a user message — either user must explicitly request the DM's reply
- [x] Requesting a DM reply when the last message in the conversation is already from Claude is rejected — a user message must come first

## Decisions
- Real-time transport: Server-Sent Events (SSE). Server pushes new messages to connected clients; clients send messages via HTTP POST
- Conversation history persists in Postgres, accessed via Drizzle ORM. Local dev Postgres runs in Docker
- Turn structure: Claude never replies automatically. Either user can explicitly ask for the DM's turn; the server rejects that request if the last message in the conversation is already from Claude, preventing back-to-back DM turns with no user message in between
- Claude model: `claude-sonnet-5` via the Anthropic API
- Offline user handling: messages always persist to Postgres regardless of SSE connection state. A reconnecting/loading client fetches full history over a regular GET endpoint, then subscribes to SSE for anything new — nothing is lost, there's no real "queueing" needed
- Anthropic API key is stored in a local `.env` file (gitignored), never committed — this applies regardless of the temporary repo-committed access codes, since leaking an API key is a real cost/abuse risk even pre-deployment
- No full DM system prompt yet (that's [dm-system-prompt.md](../model-instructions/dm-system-prompt.md), not yet planned) — this feature ships with a minimal placeholder system prompt, swapped out when that spec is implemented
