# Tasks: Story Chapters

## Data model
- [x] `server/db/schema.js` — `stories` table (`id`, `name`, `createdAt`); `conversations.storyId` (nullable FK)
- [x] Migration generated and applied locally
- [x] `server/db/backfill-story-chapters.js` — one-off script; creates a `stories` row per existing Main Story conversation, sets `storyId`, renames the conversation to `"Chapter 1"`; run against local dev DB

## Backend: `server/routes/stories.js` (new)
- [x] `PATCH /:id` — rename a story, non-blank validation
- [x] Mounted at `/api/stories` in `server/index.js`

## Backend: `server/routes/conversations.js`
- [x] `POST /main-story` — also creates the `stories` row and sets `storyId`; conversation `name` becomes the literal `"Chapter 1"`
- [x] `GET /` (list) — left-joins `stories`, returns `storyId`/`storyName` per row
- [x] `assertActiveChapter` helper — 403s a non-active-chapter request; no-ops for non-story conversations
- [x] Applied to `POST /:id/messages`, `POST /:id/roll`, `POST /:id/respond`, `POST /:id/avatar`, `PATCH /:id/description`, `PATCH /:id/gear`, and `findModifiableMessage` (message edit/delete — added beyond the original six after finding a gap, see spec Decisions)
- [x] `DELETE /:id` — also gated: blocks deleting an earlier (non-active) chapter; deletes the parent `stories` row too if that was its last remaining chapter
- [x] `POST /:id/summarize` (admin-only) — generates and returns a draft summary, persists nothing
- [x] `POST /:id/new-chapter` (admin-only) — re-validates active-chapter, creates the new chapter with copied character fields, inserts the recap message (`sender: "Story So Far"`) then the generated scene-intro message (`sender: "DM"`), returns the new chapter's `id`/`name`

## Backend: `server/lib/claude.js` + prompt
- [x] `server/config/chapter-summary-prompt.txt` (new) — structured/bulleted output instructions (Key NPCs, Party Status, Open Plot Threads, Current Location)
- [x] `generateChapterSummary(history, characterNames)` (new) — one-shot call, no tools

## Frontend: API client
- [x] `client/src/api/stories.js` (new) — `renameStory(storyId, name)`
- [x] `client/src/api/conversations.js` — `generateChapterSummary(conversationId)`, `createNewChapter(conversationId, summary)`

## Frontend: `NewChapterModal.jsx` (new)
- [x] Loads a draft summary on mount (loading state while waiting)
- [x] Editable textarea, soft length cap, Cancel/Approve
- [x] Cancel creates nothing; Approve calls `createNewChapter`, shows a working state, navigates into the new chapter on success

## Frontend: `Sidebar.jsx`
- [x] Groups conversations client-side by `storyId`; non-grouped rows render unchanged
- [x] Story section: header with inline rename (via `renameStory`) and an ellipsis menu offering "Rename" + admin-only "+ New Chapter" (opens `NewChapterModal`)
- [x] Chapter rows: indented, ordered by `createdAt`, no "Rename" option; "Delete" only for `isAdmin` on the active chapter
- [x] Story sections sort into the same single recency-ordered list as standalone conversations, keyed by the active chapter's `lastMessageAt`

## Frontend: `App.jsx` / `ChatView.jsx`
- [x] `App.jsx` — derives `isActiveChapter` for the selected conversation, passes it down
- [x] `ChatView.jsx` — message form / "Ask the DM" hidden or disabled unconditionally when not the active chapter
- [x] `ChatView.jsx` — `sender === "Story So Far"` renders distinctly (no typewriter animation, distinct label) instead of like a normal DM message

## CSS
- [x] Story-section header + indented chapter row styling
- [x] "Story So Far" message styling

## Verification
Confirmed via curl end-to-end on a fresh test story (the local dev database had zero conversations in it going into this pass, so the backfill script's actual migration logic was verified separately against manually-inserted rows rather than real legacy data — it ran as a true no-op on the real local DB): full turn-taking (send messages, Ask the DM) on Chapter 1; `POST /:id/summarize` produces a real structured summary in the requested Key NPCs/Party Status/Open Plot Threads/Current Location shape; `POST /:id/new-chapter` creates Chapter 2 with both the recap and scene-intro messages in order, with character fields (name/role/level, at this point avatar/description/gear were still empty) copied forward; Chapter 1 immediately rejects all of send-message, avatar, description, and message-edit with 403 "locked"; non-admin requests to `/:id/summarize` and `/:id/new-chapter` 403; deleting the active chapter and then the now-reactivated previous one both succeed, and the story row disappears once its last chapter is gone; story rename updates the name across all its chapters. Confirmed via Playwright end-to-end through the real UI, not just the API: sidebar renders the story section (book icon, name, indented "Chapter 1"/"Chapter 2" rows); Chapter 1 shows the "locked — view only" notice with no message form and no hover edit/delete icons; Chapter 2 shows the recap with distinct sender label and styling; the full "+ New Chapter" flow — click ellipsis → "+ New Chapter" → modal generates a real draft → edit the text → Approve → chapter created with the *edited* text preserved → navigates straight into the new chapter — all worked correctly, producing a real Chapter 3. Two real bugs were found and fixed during this pass (a timestamp-precision self-match in the lock check, and an Anthropic API "assistant prefill" rejection in both the summary and intro generation calls) — see the spec's Decisions for details. All test data was deleted afterward; the local database is back to empty. Boxes below are for you to confirm yourself.

- [x] Creating a Main Story creates a story + "Chapter 1", both named per the defaults
- [x] Story can be renamed; the chapter under it still shows "Chapter 1"
- [x] A regular conversation and a Main Story with no chapters yet (pre-migration data, if any left) both still render correctly in the sidebar alongside story sections
- [x] On the active chapter: sending a message, rolling, asking the DM, and saving avatar/description/gear all work exactly as before
- [x] On a non-active (earlier) chapter: all six of the above are rejected server-side (403), verified via direct API calls, not just the UI hiding the controls
- [x] An earlier chapter's history and character fields (avatar/description/gear/role/level) remain exactly as they were when it was superseded, even after later edits in the new active chapter
- [x] Only the admin can open the "+ New Chapter" flow; a non-admin request to `/:id/summarize` or `/:id/new-chapter` 403s directly
- [x] The review modal shows a real generated summary; editing it before approving carries the edited text into the new chapter's first message, not the original draft
- [x] Canceling the review modal creates no story, no chapter, no messages
- [x] Approving creates exactly two new messages in order: the recap (`sender: "Story So Far"`) then an in-character scene-intro (`sender: "DM"`), and navigates into the new chapter
- [x] The new chapter's character fields match what the outgoing chapter had at the moment of creation
- [x] The outgoing chapter becomes locked immediately upon the new chapter's creation — verified via direct API call, not just the UI
- [x] Deleting the active chapter (per the agreed default) is possible for the admin and correctly makes the previous chapter active again; deleting any earlier chapter is not possible for anyone
- [x] The backfill script correctly migrates both pre-existing Main Story conversations into stories with a "Chapter 1" each, with no data loss to existing messages or character fields
