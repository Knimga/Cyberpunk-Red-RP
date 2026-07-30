# Tasks: Typing Indicator

## Backend
- [x] `server/routes/conversations.js` — `POST /:id/typing`: resolves display name via `resolveSender`, publishes `{ type: "typing", sender, senderUsername }`, no persistence

## Frontend
- [x] `client/src/api/conversations.js` — `sendTypingPing(conversationId)`
- [x] `client/src/ChatView.jsx` — `typingSender` state, throttled ping (2s) on textarea input, SSE `"typing"` handling with 4s auto-clear, clear-on-new-message, reset on conversation switch, cleanup on unmount
- [x] `client/src/ChatView.jsx` — renders `.typing-indicator-bar` (dots + "[name] is typing...") anchored directly above the message form, outside `#messages`, when active
- [x] `client/src/App.css` — `.typing-indicator-bar`, `.typing-dots`, `@keyframes typing-bounce`

## Verification
Confirmed via Playwright with two separate browser contexts (Evan and Nick logged in independently, disposable test story, deleted afterward — real stories untouched): Nick typing shows "TypeTestB is typing..." with 3 animated dots on Evan's screen within the throttle window; Nick never sees their own indicator; sending the message clears Evan's indicator promptly (well before the 4s timeout); typing again after a pause re-shows it; letting it sit idle without sending auto-clears it after ~4s. One environment note from this pass: both the server and client dev servers, and Docker Desktop itself, were not running at the start — Docker was started by you, then temporary server/client instances were started for verification and shut down again afterward, per the standing dev-server rule.

## Verification (retrofit: anchored placement + left alignment)
Real play-testing found the original in-list placement effectively invisible on any conversation long enough to scroll — a new `<li>` at the bottom didn't pull the view down, so it sat below the fold. Also found the dots and text weren't aligned the same way (dots left, text centered, from an inherited `text-align: center` in the old column-flex layout). Confirmed via Playwright on a 15-message disposable test story (deleted afterward): with Evan's message list deliberately scrolled to the very top, Nick typing still shows the indicator immediately above Evan's textarea, unaffected by scroll position (`#messages`' own `scrollTop` stays untouched); dots and text render on the same left-aligned row. Boxes below are for you to confirm yourself.
- [ ] With both players' clients open on the same conversation, typing in one player's message box shows "[their name] is typing..." with an animated dot indicator, anchored just above the message box, within ~2 seconds
- [ ] The indicator is visible regardless of where you've scrolled in the message history
- [ ] Dots and text are both left-aligned on the same row
- [ ] The typing player never sees their own typing indicator
- [ ] The indicator disappears a few seconds after the typing player stops (goes idle) without sending
- [ ] The indicator disappears promptly once the typing player actually sends the message
- [ ] The name shown matches character name in a Story conversation, username in a regular conversation
- [ ] Switching conversations clears any stale typing indicator from the conversation you left
- [ ] No typing indicator appears if the other player doesn't have the conversation open at all
