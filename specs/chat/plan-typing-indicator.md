# Plan: Typing Indicator

## Data model
None.

## Backend: `conversations.js`
- New route, near `POST /:id/messages`:
  ```js
  router.post("/:id/typing", async (req, res) => {
    const [conversation] = await db
      .select({ isMainStory: conversations.isMainStory, characterNames: conversations.characterNames })
      .from(conversations)
      .where(eq(conversations.id, req.params.id));

    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    publish(req.params.id, {
      type: "typing",
      sender: resolveSender(conversation, req.user.username),
      senderUsername: req.user.username,
    });

    res.status(204).end();
  });
  ```
  Reuses the existing `resolveSender` helper (already used by `insertUserMessage`/the roll route) so the displayed name matches exactly what that player's own messages are attributed to.

## Frontend: API client
- `client/src/api/conversations.js` — `sendTypingPing(conversationId)`, a bare `POST /:id/typing` with no response body handling beyond firing the request. Callers treat it as fire-and-forget (see `ChatView.jsx` below) — a failed ping shouldn't interrupt typing or surface an error banner.

## Frontend: `ChatView.jsx`
- New state: `typingSender` (string display name, or `null`).
- New refs: `lastTypingPingRef` (timestamp of the last ping sent, for throttling) and `typingTimeoutRef` (the pending auto-clear `setTimeout` id).
- Textarea's `onChange` handler: after `setDraft(...)`, if the new value is non-empty and `Date.now() - lastTypingPingRef.current >= 2000`, call `sendTypingPing(conversationId)` (not awaited, errors ignored) and update `lastTypingPingRef.current`.
- SSE handler gains a new early-return branch (destructuring `sender`/`senderUsername` alongside the existing `type`/`message`):
  ```js
  if (type === "typing") {
    if (senderUsername !== username) {
      setTypingSender(sender);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setTypingSender(null), 4000);
    }
    return;
  }
  ```
- The existing message-created branch (the final `else`) additionally clears any active typing indicator, since a message landing means whatever was being typed is now sent: `setTypingSender(null); clearTimeout(typingTimeoutRef.current);`.
- The conversation-switch reset block (top of the main `useEffect`) also resets `typingSender` to `null`, clears `typingTimeoutRef.current`, and resets `lastTypingPingRef.current` to `0` — same treatment as the effect's other per-conversation state.
- The effect's cleanup function additionally clears `typingTimeoutRef.current`, so a pending auto-clear timer from a just-abandoned conversation can't fire `setState` after unmount/switch.
- **Retrofit — render location**: moved from a `<li>` inside `#messages` to a sibling of the message form, rendered right before `<form onSubmit={handleSend}>`, inside the `isActiveChapter` branch (so it only shows where the form itself does):
  ```jsx
  {typingSender && (
    <div className="typing-indicator-bar">
      <span className="typing-dots" aria-hidden="true">
        <span></span><span></span><span></span>
      </span>
      <span>{typingSender} is typing...</span>
    </div>
  )}
  <form onSubmit={handleSend}>...</form>
  ```
  No scroll-follow logic needed — unlike the old in-list placement, this is always on-screen since it isn't part of `#messages`' scrollable area.

## CSS
- `client/src/App.css`:
  - `.typing-indicator-bar` — `display: flex` row (not the old `#messages li.typing-indicator`), `align-items: center`, small italic muted text, `gap` between the dots and the text, `margin-bottom` for spacing above the form. A plain row lays dots and text on one line by construction — no `text-align` needed (see spec Decisions for the centering bug this sidesteps).
  - `.typing-dots` — inline-flex, small gap. Unchanged from the original.
  - `.typing-dots span` — 5px circles, `background: currentColor` (inherits the indicator's muted text color), `animation: typing-bounce 1.2s infinite ease-in-out`, staggered via `nth-child(2)`/`nth-child(3)` `animation-delay`. Unchanged from the original.
  - `@keyframes typing-bounce` — translateY + opacity pulse, three-dot bounce. Unchanged from the original.

## Explicitly out of scope for this pass
- Showing typing state anywhere outside the active conversation (e.g. a sidebar badge on a conversation you don't have open) — only relevant to whoever has that exact conversation open, same reach as everything else on this SSE channel.
- Typing indicators for the DM/Claude — that's the unrelated existing "awaiting reply" spinner.
- Any server-side rate limiting beyond the client's own throttle — at this app's scale (two users) it isn't needed.

## Structure
```
server/
  routes/
    conversations.js       (edited: POST /:id/typing)
client/
  src/
    api/
      conversations.js     (edited: sendTypingPing)
    ChatView.jsx             (edited: typing state/refs, throttled ping on input, SSE handling, render)
    App.css                  (edited: .typing-indicator, .typing-dots, @keyframes typing-bounce)
```
