# Plan: Story Chapters

## Data model
- New table `stories`: `id` (uuid, pk), `name` (text, not null), `createdAt` (timestamp).
- `conversations` gains `storyId` (uuid, nullable, references `stories.id`) — null for regular conversations and (pre-migration) untouched rows; set on every Main Story chapter.
- No new column for chapter position — "Chapter N" is derived from `ORDER BY createdAt` among conversations sharing a `storyId`, never stored (see spec Decisions for why).
- `isMainStory` is unchanged and still set on every chapter row.

## Backend: `server/db/schema.js` + migration + backfill
- Add `stories` table and `conversations.storyId` as above; generate and apply migration.
- New one-off script `server/db/backfill-story-chapters.js` (same shape as `backfill-author-username.js`): for each existing `isMainStory` conversation, insert a `stories` row with `name` = that conversation's current `name`, set the conversation's `storyId` to the new row's id, and rename the conversation to `"Chapter 1"`.

## Backend: new `server/routes/stories.js`
- Mounted at `/api/stories` in `server/index.js`, alongside the existing `/api/conversations` mount.
- `PATCH /:id` — body `{ name }`, same non-blank validation as conversation rename. No admin restriction (matches today's unrestricted conversation rename — see spec Open Questions if that should change).

## Backend: `server/routes/conversations.js`
- `POST /main-story` — now also creates the `stories` row (`name` = "<CharacterA> & <CharacterB>", today's existing default) and sets the conversation's `storyId` to it; the conversation's own `name` becomes the literal `"Chapter 1"` instead of the story-style name.
- `GET /` (list) — left-joins `stories` so each row carries `storyId` and `storyName` (null for non-chapter conversations). The client derives grouping, ordering, and "is this the active chapter" from the already-flat list, same as it already derives `dmCanRespond` and message locking from already-fetched data — no new endpoint needed just to read this.
- New shared boolean helper `hasLaterChapter(conversationId, storyId, createdAt)`: does a conversation with the given `storyId` and a `createdAt` later than the given one — *excluding the conversation itself by id* — exist? Always false for a `storyId` of `null`. The id-exclusion matters: Postgres stores timestamps at microsecond precision, but Drizzle round-trips a fetched `createdAt` through a JS `Date` (millisecond precision), so comparing a row's real stored value against a truncated copy of its own timestamp can spuriously self-match — excluding by id sidesteps that instead of trying to out-precision it.
- `assertActiveChapter(conversationId, conversation, res)` wraps `hasLaterChapter` for the six route call sites: 403s ("This chapter is locked — start a new chapter to continue.") if true, writing the response itself.
- Applied at the top of the six existing mutating routes that a Main Story conversation currently has: `POST /:id/messages`, `POST /:id/roll`, `POST /:id/respond`, `POST /:id/avatar`, `PATCH /:id/description`, `PATCH /:id/gear` — **and** `findModifiableMessage` (backs the message edit/delete routes), which needed the same check directly: its existing "is there a later GM reply in this conversation" logic doesn't catch a chapter that went inactive while its last message was still a user message. `findModifiableMessage` returns a `{ status, error }` pair like its other checks rather than writing to `res` itself, so it calls `hasLaterChapter` directly instead of `assertActiveChapter`.
- `DELETE /:id` also gained the same check: blocks deleting a non-active chapter (earlier chapters are permanently protected), but still allows deleting the *active* chapter — undoing an accidental "+ New Chapter" reactivates the one before it. If deleting a chapter leaves its story with zero remaining chapters, the now-empty `stories` row is deleted in the same transaction — no orphaned section left in the sidebar.
- New `POST /:id/summarize` (admin-only, 403 otherwise) — `:id` is the current active chapter. Fetches its full message history, calls a new `generateChapterSummary(history, characterNames)` in `claude.js`, returns `{ summary }`. Nothing is persisted by this call.
- New `POST /:id/new-chapter` (admin-only) — `:id` is the current active chapter, body `{ summary }` (the admin-approved, possibly-edited text).
  - Re-validates `:id` is still the active chapter (closes the same kind of race `pendingReplies` closes for `/:id/respond` — someone could theoretically have started another new chapter a moment earlier).
  - Creates the new chapter: `storyId` copied, `name` = `"Chapter " + (count of existing chapters in this story + 1)`, `characterNames`/`characterDetails`/`avatarImages`/`characterDescriptions`/`characterGear` all copied verbatim from the outgoing chapter.
  - Inserts the recap as the new chapter's first message: `role: "assistant"`, `sender: "Story So Far"` (distinct from `"DM"` — see spec Decisions), `content` = the approved summary text.
  - Calls `generateReply` directly (not via `/:id/respond`) with history = just that one recap message row, plus the copied `characterNames`/`characterDetails`/`characterDescriptions`/`characterGear`, to produce the scene-opening text; inserts that as the second message (`sender: "DM"`, normal role/shape).
  - Both inserts publish the normal `{ type: "created", message }` SSE envelope.
  - Returns `{ id, name }` of the new chapter so the client can navigate straight to it.

## Backend: `server/lib/claude.js`
- New `generateChapterSummary(history, characterNames)` — a one-shot Anthropic call, no MCP tools, no tool-use loop (nothing here needs lore lookups or dice). Uses a new dedicated prompt file rather than reusing `dm-system-prompt.txt`, since summarizing is a fundamentally different task from in-character narration. The transcript is wrapped as a single user message (`"Here is the chapter transcript:\n\n<transcript>"`) rather than passed through as literal `messages` history — the Anthropic API rejects a `messages` array that doesn't end in a `user` turn as unsupported "assistant message prefill," and a chapter's real history naturally ends with the DM's last reply.
- New `server/config/chapter-summary-prompt.txt` — instructs a structured, bulleted output with explicit sections (Key NPCs, Party Status, Open Plot Threads, Current Location), reducing the odds of the summary losing a thread compared to free-form prose (per earlier brainstorm).
- `generateReply` itself is unchanged — the new-chapter flow calls it exactly as `/:id/respond` already does, but `[recap]` alone hits the same "must end in user" rejection (a lone assistant-role message, no user turn at all), so a synthetic, never-persisted kickoff message (`{ role: "user", sender: "System", content: "Begin the new chapter now..." }`) is appended after the recap before calling it.

## Frontend: API client (`client/src/api/conversations.js`, new `client/src/api/stories.js`)
- `client/src/api/stories.js` (new) — `renameStory(storyId, name)` → `PATCH /api/stories/:id`.
- `client/src/api/conversations.js` — `generateChapterSummary(conversationId)` → `POST /:id/summarize`; `createNewChapter(conversationId, summary)` → `POST /:id/new-chapter`.

## Frontend: `NewChapterModal.jsx` (new)
- Mirrors `NewMainStoryModal.jsx`'s overlay pattern, not a new interaction style.
- On mount: calls `generateChapterSummary`, shows a loading state while waiting.
- Once loaded: an editable `<textarea>` pre-filled with the draft (generous soft length cap, not the 500-char player-field limit — see spec Open Questions), Cancel/Approve actions.
- Cancel: closes the modal, no request beyond the summary generation that already happened — nothing is created.
- Approve: calls `createNewChapter`, shows a brief working state (this call also generates the scene-intro, so it takes a few seconds like any DM reply), then calls the same `onConversationCreated(id)` callback pattern `Sidebar.jsx` already uses for new conversations/new Main Stories, navigating straight into the new chapter.

## Frontend: `Sidebar.jsx`
- Conversations are grouped client-side by `storyId` before rendering: rows with no `storyId` render exactly as today; rows sharing a `storyId` render as a section instead of individual top-level `<li>`s.
- A story section: header shows `storyName` with the same inline-rename interaction conversations already have (`renamingId`/`renameDraft`/blur-or-Enter-commits/Escape-cancels), just calling `renameStory` instead of `renameConversation`. It gets its own `conversation-menu`-style ellipsis, opening a popover with "Rename" (as today) plus a new "+ New Chapter" option, admin-only, opening `NewChapterModal` for that story's active chapter id — not a separate always-visible button. Beneath the header, chapters render indented, ordered by `createdAt`, labeled by their own (fixed) `name`.
- A chapter's own `conversation-menu` popover drops the "Rename" option entirely (names are never editable) and only shows "Delete" when `isAdmin` **and** it's the story's active chapter (earlier chapters are permanently protected — see spec Open Questions on whether the active one should be deletable at all).
- Sidebar-level sort order: each story section's effective sort key is its active chapter's `lastMessageAt`, interleaved with standalone conversations in the same single list, preserving today's "sorted by recent activity" behavior at the group level.

## Frontend: `App.jsx` / `RightPanel.jsx` / `ChatView.jsx`
- No new props needed beyond what already flows through — `myCharacterName`/`myCharacterDetails`/`myAvatarUrl`/`myDescription`/`myGear` are already derived from `selectedConversation`, and a chapter is just a conversation, so this continues to work unchanged for any chapter, active or not.
- `ChatView.jsx` — the "Ask the DM" button, message send form, and edit/delete icons all end up disabled/hidden on a locked chapter for the same reason they already are today when `dmCanRespond` is false or a message is locked: the server rejects the action and the client already treats a rejected/absent affordance as the normal case. The one new bit: a locked (non-active) chapter needs its send-message form and "Ask the DM" button hidden or disabled *unconditionally*, not just conditionally on last-message-role — likely a new `isActiveChapter` boolean passed down from `App.jsx` (computed the same way `Sidebar.jsx` does, from the already-fetched conversations list).
- Message rendering: `m.sender === "Story So Far"` gets a distinct treatment (no `AnimatedGMReply`, a visually distinct label) instead of being treated like a normal `"DM"` message.

## CSS
- `client/src/App.css` — new rules for the story-section header (likely close to today's `#sidebar li` styling, with indentation for chapter rows beneath it) and the "Story So Far" message treatment. No changes needed to any already-shipped rule.

## Explicitly out of scope for this pass
- Any UI for browsing/searching across a story's full chapter history at once (each chapter is still viewed one at a time)
- Regenerating a chapter summary after the fact, or editing an already-approved recap message (it's an ordinary immutable GM message once created, like any other)
- Auto-detecting when a chapter has gotten "too big" — starting a new chapter stays a manual, admin-triggered action

## Structure
```
server/
  config/
    chapter-summary-prompt.txt   (new)
  db/
    schema.js                    (edited: stories table, conversations.storyId)
    migrations/                   (new migration)
    backfill-story-chapters.js    (new, one-off)
  lib/
    claude.js                     (edited: generateChapterSummary)
  routes/
    conversations.js              (edited: hasLaterChapter/assertActiveChapter, findModifiableMessage + DELETE /:id gating, POST /:id/summarize, POST /:id/new-chapter, list join)
    stories.js                    (new: PATCH /:id)
  index.js                        (edited: mount /api/stories)
client/
  src/
    api/
      conversations.js            (edited: generateChapterSummary, createNewChapter)
      stories.js                  (new: renameStory)
    NewChapterModal.jsx            (new)
    Sidebar.jsx                    (edited: story-section grouping/rendering)
    App.jsx                        (edited: derives isActiveChapter)
    ChatView.jsx                   (edited: locked-chapter gating, "Story So Far" message treatment)
    App.css                        (edited: story-section + recap-message styling)
```
