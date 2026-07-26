# Plan: Character Avatar

## Data model
- `conversations` gains one column: `avatar_images` jsonb, nullable — `{ "<username>": "<data URL>" }`. Unlike `character_names`/`character_details`, keys can be added or overwritten after creation.

## Backend: body size limit
- `server/index.js` — `express.json()` limit raised from the default 100kb to `5mb`, since a base64-encoded 3MB image comes in around 4MB. This is the only route needing a larger body; raising the global limit is simpler than a per-route parser given this app's low traffic and small route count.

## Backend: `conversations.js`
- New constants: `MAX_AVATAR_BYTES = 3 * 1024 * 1024`, `ALLOWED_AVATAR_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"]`.
- `POST /:id/avatar` — body `{ image: "data:<mime>;base64,<data>" }`.
  - Fetches the conversation; 404 if missing, 400 if not `isMainStory`.
  - Parses the data URL; 400 if it doesn't match `data:<allowed mime>;base64,...`.
  - Decodes the base64 payload and checks its byte length against `MAX_AVATAR_BYTES`; 400 if over.
  - Reads the conversation's current `avatarImages`, sets `[req.user.username]` to the submitted data URL, writes it back (read-modify-write on the jsonb column — acceptable given this app's scale: two users, no realistic concurrent-upload race).
  - Returns `{ avatarImages }`.
- `GET /` (list) — select gains `avatarImages` so the right panel can read it from the already-fetched conversations list.

## Frontend: API client
- `client/src/api/conversations.js` — `uploadAvatar(conversationId, dataUrl)` → `POST /:id/avatar`.

## Frontend: `AvatarUpload.jsx` (new)
- Props: `conversationId`, `avatarUrl` (current data URL or undefined), `onUploaded` (callback after a successful upload, used to trigger `refreshConversations`).
- Renders the 250×300 frame. Clicking it (regardless of current state) opens a hidden `<input type="file" accept="image/png,image/jpeg,image/gif,image/webp">` via a ref.
- On file selection: client-side checks size (≤3MB) and type against the same allowlist; shows an inline error and aborts if either fails. Otherwise reads the file via `FileReader.readAsDataURL`, calls `uploadAvatar`, then calls `onUploaded()` on success (or shows the returned error).
- When `avatarUrl` is set, renders an `<img>` filling neither more nor less than natural size, centered via flexbox, frame `overflow: hidden`. When unset, renders an upload glyph + "Upload Image" label centered in the frame.

## Frontend: `RightPanel.jsx` / `App.jsx`
- `App.jsx` — derives `myAvatarUrl = selectedConversation?.avatarImages?.[session.username]`, passes it and `refreshConversations` (as `onAvatarUploaded`) to `RightPanel`.
- `RightPanel.jsx` — renders `<AvatarUpload>` between `#character-name-header` and `#character-role-level`, only when `myCharacterName` is set (same Main-Story gate as the rest of the block).

## CSS
- `client/src/App.css` — `.avatar-frame`: fixed 250×300, centered horizontally, border matching the panel's existing border color, `overflow: hidden`, flex-centered contents, `cursor: pointer`. `.avatar-frame img`: no explicit width/height (natural size, centered, clipped by the frame). `.avatar-frame .avatar-placeholder`: centered upload glyph + small label, gray/muted to match the rest of the identity block's understated styling.

## Explicitly out of scope for this pass
- Cropping/resizing UI — upload is take-it-as-is, frame just clips
- Deleting an avatar back to blank (only replace is supported; not asked for)
- Live SSE push of a newly uploaded avatar to the other player's open session

## Structure
```
server/
  index.js                      (edited: express.json limit)
  db/
    schema.js                   (edited: avatar_images)
    migrations/                  (new migration)
  routes/
    conversations.js             (edited: POST /:id/avatar, list select)
client/
  src/
    api/
      conversations.js           (edited: uploadAvatar)
    AvatarUpload.jsx              (new)
    RightPanel.jsx                 (edited: renders AvatarUpload)
    App.jsx                        (edited: derives/passes myAvatarUrl)
    App.css                        (edited: .avatar-frame styling)
```
