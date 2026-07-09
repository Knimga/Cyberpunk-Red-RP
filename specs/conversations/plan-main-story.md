# Plan: Main Story

## Data model
- `conversations` gains two columns:
  - `is_main_story` boolean, not null, default false
  - `character_names` jsonb, nullable — `{ "<username>": "<Character Name>" }`, populated once at creation, never updated
- No changes to `messages` — a Main Story message's `sender` column just holds the character name instead of the username (see below), reusing the existing column rather than adding a new one.

## Backend: roster endpoint (small auth extension)
- `GET /api/auth/users` (behind `requireAuth`): returns `[{ username }, { username }]` for the two configured users, no codes/isAdmin. This is what the character-name modal uses to label its two fields — the client has no other way to know both usernames (`session` only carries the logged-in user's own).

## Backend: conversations routes
- `POST /api/conversations/main-story` — body `{ characterNames: { [username]: name } }`.
  - 400s if either configured username is missing or blank after trimming.
  - Capitalizes the first letter of each name server-side (authoritative — the spec requirement holds regardless of what the client sends).
  - Same 50-conversation cap check as regular creation (shared count, same `MAX_CONVERSATIONS`).
  - Creates the conversation with `isMainStory: true`, `characterNames` set, `name: "<Character A> & <Character B>"`, `lastMessageAt: now`. No first message — this is the one place conversation creation isn't tied to sending a message (per the spec's Decisions).
  - Returns `{ id, name, isMainStory: true }`.
- `GET /` (list) — select list gains `isMainStory` and `characterNames` so the sidebar can render the book icon and `ChatView` can resolve "my character name" without a second round-trip.
- `POST /:id/messages` — now fetches the conversation row first. If `isMainStory`, resolves `sender` from `characterNames[req.user.username]` instead of `req.user.username`; otherwise unchanged. (A missing mapping would mean corrupted data, not a real-world case — not specially handled.)
- `POST /:id/respond` — now fetches the conversation row alongside the message history, and passes `conversation.characterNames` (or `null` for a regular conversation) through to `generateReply`.

## Backend: `claude.js`
- `generateReply(history, characterNames)` — new optional second parameter.
- `buildPlayerRoster(characterNames)`: if `characterNames` is provided, builds the roster line from `Object.values(characterNames)` instead of the real `users` config usernames. Falls back to today's behavior (real usernames) when `characterNames` is absent — i.e. every non-Main-Story conversation behaves exactly as it does today.

## Frontend: API client
- `client/src/api/auth.js` — add `listUsers()` → `GET /api/auth/users`.
- `client/src/api/conversations.js` — add `createMainStory(characterNames)` → `POST /api/conversations/main-story`.

## Frontend: new modal
- `client/src/NewMainStoryModal.jsx` (new) — two labeled text inputs (one per roster username, fetched via `listUsers()`), both required to submit. Client-side capitalizes-first-letter live for immediate feedback (server remains authoritative). "Begin" calls `createMainStory`, then the same `onConversationCreated(id)` callback regular creation uses; "Cancel" closes without creating anything.
- A plain overlay + centered panel — this project's first real modal (rename uses inline edit, delete uses `window.confirm()`, per [conversation-management.md](conversation-management.md)'s Decisions), justified here because two required fields need to be gathered together before anything is created, which neither of those existing patterns can do.

## Frontend: Sidebar
- `client/src/Sidebar.jsx` — "+ New Main Story" button added above "+ New Convo", opens `NewMainStoryModal`. Each conversation row prefixes `📖 ` before the name when `c.isMainStory`.

## Frontend: App / ChatView
- `client/src/App.jsx` — fetches the roster once via `listUsers()` after login (alongside the existing conversations refresh), passes it to `Sidebar`. Also derives `selectedConversation` from the already-fetched `conversations` list (`conversations.find(c => c.id === selectedConversationId)`) and passes `isMainStory`/`myCharacterName` down to `ChatView` — no extra fetch needed since the list already carries `characterNames`.
- `client/src/ChatView.jsx` — textarea placeholder becomes `Message as ${myCharacterName ?? username}` when a conversation is selected, so the input reflects the same identity the messages themselves are labeled with. No change to how messages render — `m.sender` already holds the right value per the spec's storage decision.

## Explicitly out of scope for this pass
- Editing a character name after creation (spec requirement: locked forever)
- Any validation beyond "non-blank" on character names (length limits, profanity filters, etc.)
- A dedicated roster/settings page — `GET /api/auth/users` exists solely to feed this modal

## Structure
```
server/
  db/
    schema.js                 (edited: is_main_story, character_names)
    migrations/                (new migration)
  routes/
    auth.js                    (edited: GET /users)
    conversations.js           (edited: POST /main-story, list select, message attribution)
  lib/
    claude.js                  (edited: characterNames param)
client/
  src/
    api/
      auth.js                  (edited: listUsers)
      conversations.js         (edited: createMainStory)
    NewMainStoryModal.jsx       (new)
    Sidebar.jsx                 (edited: new button, icon, modal wiring)
    App.jsx                     (edited: roster fetch, selectedConversation derivation)
    ChatView.jsx                 (edited: placeholder uses character name)
```
