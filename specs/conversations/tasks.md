# Tasks: Conversation Management

## Data model
- [x] `server/db/schema.js` — add `conversations.last_message_at`
- [x] Migration generated and applied; backfill `last_message_at` for the existing seeded conversation from its latest message

## Backend: auth extension
- [x] `middleware/requireAuth.js` — attaches `isAdmin` to `req.user`
- [x] `routes/auth.js` — `/login` and `/me` both return `isAdmin`

## Backend: conversations routes
- [x] Remove `GET /main`
- [x] `GET /api/conversations` — list, ordered by `last_message_at` desc
- [x] `POST /api/conversations` — create-with-first-message; 400s at the 50-conversation cap with a clear error message
- [x] `POST /api/conversations/:id/messages` — also bumps `last_message_at`
- [x] `POST /api/conversations/:id/respond` — also bumps `last_message_at`
- [x] `PATCH /api/conversations/:id` — rename, either user
- [x] `DELETE /api/conversations/:id` — admin-only (403 otherwise), deletes messages + conversation in a transaction

## Frontend: API client
- [x] `client/src/api/conversations.js` — `listConversations`, `createConversation`, `renameConversation`, `deleteConversation`; remove `getMain`
- [x] `client/src/api/auth.js` — passes through `isAdmin`

## Frontend: layout restructure
- [x] `client/src/App.jsx` — owns `selectedConversationId` (starts `null`) and `isAdmin`; renders `Sidebar` + (`ChatView` or empty state)
- [x] `client/src/Sidebar.jsx` — fetches list on mount, "+ New Convo" clears selection, hover highlight, click-to-select
- [x] `client/src/Sidebar.jsx` — ellipsis menu per row: Rename (inline edit) always visible, Delete Convo only if `isAdmin`
- [x] Delete confirms via `window.confirm()`; clears selection if the deleted conversation was selected
- [x] `client/src/ChatView.jsx` — takes `conversationId` prop; `null` renders empty state with "+ New Convo" placeholder text
- [x] `client/src/ChatView.jsx` — sending with `conversationId === null` calls `createConversation`, then selects the new id via `onConversationCreated`
- [x] `client/src/ChatView.jsx` — history-load/SSE-subscribe effect keyed on `[conversationId]`, tearing down and re-establishing on switch (reusing the existing StrictMode-safe cancellation pattern)
- [x] Cap-hit error surfaces via the existing `role="alert"` notice pattern

## Verification
Confirmed via curl (auth, list/create/rename/delete permissions, 403/401 checks, transactional delete) and Playwright browser sessions for both users (sidebar rendering, empty state, create-on-send, rename, admin-only delete menu, conversation switching, hover highlight). Cap tested by temporarily setting `MAX_CONVERSATIONS = 1` rather than creating 50 real conversations, then reverted. All test conversations/messages were cleaned up; your real "Main" conversation history was left untouched throughout. Boxes below are for you to confirm yourself.
- [x] Fresh page load shows no conversation selected, empty chat area, textarea placeholder "+ New Convo"
- [x] Sending a message with none selected creates a conversation named with today's date and selects it
- [x] Sidebar lists conversations sorted by most recent activity, updates after sending/creating
- [x] Hovering a sidebar entry shows a subtle highlight
- [x] Rename via the ellipsis menu updates the sidebar immediately
- [x] Non-admin user does not see "Delete Convo" in the menu; admin user does
- [x] Non-admin hitting `DELETE /api/conversations/:id` directly gets 403 regardless of UI
- [x] Admin deleting the currently-selected conversation returns the UI to the empty state
- [x] Creating a 51st conversation is blocked with a clear inline error (may need to temporarily lower the cap locally to test without creating 50 real conversations)
- [x] Switching between two existing conversations loads the right history and live updates keep working (no stale SSE subscription from the previous conversation)
