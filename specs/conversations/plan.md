# Plan: Conversation Management

## Approach
Replace the single hardcoded "main" conversation flow with a real sidebar + list of conversations. This touches the schema (a sortable "last activity" field), the conversations routes (list/create/rename/delete replace the old `/main`), the auth layer (admin flag needs to reach the client), and a real restructuring of the frontend around a sidebar + selected-conversation state instead of ChatView owning everything itself.

## Data model
- Add `conversations.last_message_at` (timestamptz, not null, defaults to `now()`). Set at conversation creation, updated every time a message is inserted into that conversation (both user messages and DM replies). This is what the sidebar sorts by — a dedicated column avoids an aggregate/JOIN query on every sidebar load.
- Migration backfills `last_message_at` for the existing seeded "Main" conversation from its latest message's `created_at` (it already has real messages in it — see [shared-conversation.md](../chat/shared-conversation.md)'s test history).
- `is_main` stays in the schema, unused. No data loss, no need to touch it — see [Decisions in the spec](conversation-management.md).

## Backend: auth changes (small extension of the auth feature)
- `middleware/requireAuth.js`: look up the full user record by username (import `users` from `config/users.js`) and attach `isAdmin` to `req.user`, alongside the existing `username`.
- `routes/auth.js`: `/login` and `/me` both return `isAdmin` in their JSON body now, not just `username` — the client needs it to decide whether to render "Delete Convo" at all (the actual guard is still server-side, per [access-codes.md](../auth/access-codes.md)'s decision).

## Backend: conversations routes (`server/routes/conversations.js`)
All behind `requireAuth`, as before.
- **Remove** `GET /main` — no longer meaningful once there's a real list.
- `GET /` — list all conversations (`id`, `name`, `lastMessageAt`), ordered by `lastMessageAt` descending. This is what the sidebar renders.
- `POST /` — create-with-first-message, body `{ content }`. Rejects with `400` if there are already 50 conversations (`{ error: "You've hit the 50-conversation limit. Delete an old conversation to make room." }`) — the client surfaces this through the existing `role="alert"` notice pattern, no new modal component. Otherwise: creates the conversation (name defaults to today's date, e.g. "July 7, 2026"), inserts the first message (`sender: req.user.username`, `role: "user"`), sets `lastMessageAt`, and returns the new conversation's `{ id, name }`. This mirrors `POST /:id/messages` but for the "no conversation selected yet" case — kept as a separate route rather than overloading `:id` with a magic `"new"` value.
- `POST /:id/messages` (existing) — additionally updates `last_message_at` on the conversation when it inserts a message.
- `POST /:id/respond` (existing) — additionally updates `last_message_at` when it saves Claude's reply.
- `PATCH /:id` — rename, body `{ name }`. Either user can rename any conversation — the spec doesn't restrict this to admin.
- `DELETE /:id` — admin-only: `403` if `!req.user.isAdmin` (checked server-side; the UI hiding the menu option is not the guard). Deletes the conversation's messages and the conversation itself inside a `db.transaction` (the existing FK has no cascade, and adding one is an unnecessary schema change when the route can just do both deletes atomically).

## Frontend: restructuring
Currently `App.jsx` renders `ChatView` directly post-login, and `ChatView` owns everything (fetches "main", loads history, subscribes SSE). That collapses once there's a real list:

- `client/src/App.jsx` becomes the owner of `selectedConversationId` (`null` initially — nothing selected on load) and `isAdmin` (from the login/me response). Renders `<Sidebar>` + either an empty-state prompt or `<ChatView>`, side by side.
- `client/src/Sidebar.jsx` (new): fetches `GET /api/conversations` on mount and after any action that changes the list (create/rename/delete — a simple `refresh()` it calls itself, not a live SSE feed; see Explicitly Out of Scope). Renders:
  - "+ New Convo" fixed at the top — clicking it sets `selectedConversationId` to `null` (does *not* create anything yet; creation only happens at send-time, per the spec's decision).
  - Each conversation as a row: name, subtle hover highlight (CSS `:hover`), click selects it (`onSelect(id)`).
  - An ellipsis (⋯) button per row. Left-click opens a small menu with "Rename" and, only if `isAdmin`, "Delete Convo".
    - Rename swaps the row's name for an inline `<input>`, pre-filled, committing on Enter/blur via `PATCH /:id`, then refreshing the list.
    - Delete Convo confirms via a native `window.confirm()` — no custom modal for this; if confirmed, calls `DELETE /:id`, refreshes the list, and if the deleted conversation was the selected one, clears the selection back to the empty state.
- `client/src/ChatView.jsx`: takes `conversationId` as a prop instead of calling a hardcoded `getMain()`.
  - When `conversationId` is `null`: renders the empty/waiting state — no message list, textarea placeholder reads "+ New Convo" instead of "Message as {username}". Sending in this state calls the new `POST /api/conversations` (create-with-first-message) instead of `POST /:id/messages`; on success, calls `onConversationCreated(newId)` (a prop from `App`) so the parent selects it and the sidebar refreshes.
  - When `conversationId` is set: same history-load + SSE-subscribe flow as today, but the effect now depends on `[conversationId]` instead of running once — switching conversations tears down the old SSE subscription, clears `messages`/`awaitingReply` state, and re-loads for the new id. This reuses the same StrictMode-safe `cancelled` guard pattern already in place.
- `client/src/api/conversations.js`: add `listConversations`, `createConversation(content)`, `renameConversation(id, name)`, `deleteConversation(id)`; remove `getMain`.
- `client/src/api/auth.js`: `login`/`me` responses now carry `isAdmin` too — no shape change needed beyond passing it through.

## Explicitly out of scope for this pass
- Live cross-user sidebar sync (if the other user creates/renames/deletes a conversation, you see it next time you fetch the list, not instantly via a push) — "both users see the same shared set" is satisfied by both hitting the same list endpoint, not by a new SSE channel for the list itself
- The "main"/pinned conversation (deferred, per the spec)
- Any conversation search/filter/reordering beyond recency sort
- Rename/delete keyboard shortcuts or undo

## Structure
```
server/
  db/
    schema.js                (edited: last_message_at)
    migrations/               (new migration + backfill)
  middleware/
    requireAuth.js            (edited: attaches isAdmin)
  routes/
    auth.js                   (edited: /login, /me return isAdmin)
    conversations.js          (edited: list/create/rename/delete, drop /main)
client/
  src/
    App.jsx                   (edited: owns selectedConversationId, isAdmin, layout)
    Sidebar.jsx                (new)
    ChatView.jsx               (edited: conversationId prop, empty state)
    api/
      auth.js                  (edited: isAdmin passthrough)
      conversations.js         (edited: list/create/rename/delete, drop getMain)
```
