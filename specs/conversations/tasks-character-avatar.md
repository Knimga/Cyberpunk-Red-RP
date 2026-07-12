# Tasks: Character Avatar

## Data model
- [ ] `server/db/schema.js` — `avatar_images` jsonb column
- [ ] Migration generated and applied

## Backend
- [ ] `server/index.js` — `express.json()` body limit raised to `5mb`
- [ ] `POST /api/conversations/:id/avatar` — validates `isMainStory`, data URL shape, mime allowlist, and size (≤3MB); stores under the uploader's username in `avatar_images`
- [ ] `GET /api/conversations` — list select includes `avatarImages`

## Frontend
- [ ] `client/src/api/conversations.js` — `uploadAvatar(conversationId, dataUrl)`
- [ ] `client/src/AvatarUpload.jsx` — 250×300 frame, blank state with upload glyph, click-to-upload/replace, client-side size/type validation, error display
- [ ] `client/src/RightPanel.jsx` — renders `AvatarUpload` between the name header and the Role/Level line
- [ ] `client/src/App.jsx` — derives/passes `myAvatarUrl` and an upload-complete refresh callback
- [ ] `client/src/App.css` — `.avatar-frame` styling (fixed size, centered/clipped image, placeholder glyph)

## Verification
Confirmed via Playwright (blank-state placeholder + upload glyph shown before any upload, frame measures exactly 250×300 via `getBoundingClientRect`, a non-image file is rejected client-side with a visible error, a small 1×1 PNG uploads and renders centered/unscaled, an 800×800 PNG uploads and renders at its full natural size with the frame clipping the overflow — no scaling in either direction, avatar persists after navigating to another conversation and back) and curl directly against `POST /:id/avatar` (non-data-URL string, disallowed mime type, and an oversized payload the client wouldn't have sent all 400 with `Image must be...` messages; a payload sized specifically to land under Express's global 5mb body limit but over the route's own 3MB decoded-size check confirms the route's own size validation is doing real work, not just relying on Express's blunter limit; a non-Main-Story conversation id 400s regardless of what's in the request body). Test avatars uploaded to the two real Main Story conversations during verification were reset back to null afterward — no lasting change to your actual data. Boxes below are for you to confirm yourself.
- [ ] Uploading a valid image on a fresh Main Story (no prior avatar) replaces the blank placeholder with the image
- [ ] Re-selecting a new image replaces the previous one
- [ ] An oversized file (>3MB) is rejected client-side with a visible error
- [ ] A non-image file is rejected client-side with a visible error
- [ ] Hitting `POST /:id/avatar` directly with an oversized/invalid payload 400s regardless of client-side gating
- [ ] Hitting `POST /:id/avatar` for a non-Main-Story conversation 400s
- [ ] A very large-dimension image is centered and clipped to the 250×300 frame, not scaled to fit
- [ ] A very small-dimension image is centered in the frame with empty space around it, not stretched
- [ ] Re-opening the conversation (or switching away and back) still shows the uploaded avatar
- [ ] The other player's avatar (or lack thereof) is unaffected by this player's upload
- [ ] The frame is absent entirely for non-Main-Story conversations
