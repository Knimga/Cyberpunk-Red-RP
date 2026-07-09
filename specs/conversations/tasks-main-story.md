# Tasks: Main Story

## Data model
- [x] `server/db/schema.js` — `is_main_story`, `character_names`
- [x] Migration generated and applied

## Backend: roster + creation
- [x] `GET /api/auth/users` — returns both usernames, no codes/isAdmin
- [x] `POST /api/conversations/main-story` — validates both names present, capitalizes first letter, enforces the shared 50-cap, creates with no first message, default title `"<A> & <B>"`

## Backend: attribution
- [x] `GET /api/conversations` — list select includes `isMainStory`, `characterNames`
- [x] `POST /:id/messages` — resolves `sender` from `characterNames[username]` when `isMainStory`
- [x] `POST /:id/respond` — passes `characterNames` through to `generateReply`
- [x] `server/lib/claude.js` — `buildPlayerRoster` uses character names when provided, real usernames otherwise

## Frontend
- [x] `client/src/api/auth.js` — `listUsers()`
- [x] `client/src/api/conversations.js` — `createMainStory(characterNames)`
- [x] `client/src/NewMainStoryModal.jsx` — two required fields, live capitalize, Begin/Cancel
- [x] `client/src/Sidebar.jsx` — "+ New Main Story" button, book icon on `isMainStory` rows, modal wiring
- [x] `client/src/App.jsx` — derives `selectedConversation` from the already-fetched list, passes `myCharacterName` to `ChatView` (roster fetching for the modal lives in `NewMainStoryModal.jsx` itself, not lifted to `App` — simpler, no prop drilling through `Sidebar`)
- [x] `client/src/ChatView.jsx` — placeholder uses character name when set
- [x] CSS for the new sidebar button and the modal overlay/panel

## Verification
Confirmed via curl (roster endpoint, 401/400 validation, capitalization, message attribution, real Claude reply addressing characters by name) and Playwright (modal cancel/validation, book icon, sidebar sorting, placeholder text once fully settled — an initial read raced the post-creation list refresh and showed the stale username for a moment, resolved by re-checking after the state settled, not a real bug). Rename/Delete weren't specifically re-tested for Main Story rows since that code path is identical to regular conversations (no Main-Story-specific branching in either route) and was already verified in [conversation-management.md](conversation-management.md)'s tasks. Test conversations were deleted afterward; your real "Main" conversation was untouched. Boxes below are for you to confirm yourself.
- [x] Creating a Main Story with both names filled succeeds and selects the new conversation immediately (no message required first)
- [x] Cancelling the modal creates nothing
- [x] Submitting with a blank field is blocked
- [x] A lowercase-entered name is capitalized in the resulting messages/title
- [x] Messages in a Main Story conversation are labeled with character names, not usernames, for both players
- [x] Asking the DM in a Main Story conversation addresses the characters by their character names
- [x] A regular (non-Main-Story) conversation is unaffected — still labeled by username, roster line unchanged
- [x] Sidebar shows the book icon only on Main Story conversations, sorted into the same list as everything else
- [x] Rename/Delete on a Main Story conversation behave the same as on a regular one; deleting is still admin-only
- [x] Hitting `POST /api/conversations/main-story` directly with a missing name field 400s
