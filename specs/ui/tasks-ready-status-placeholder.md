# Tasks: "Mark Ready" / Party Ready Status (visual placeholder)

## Frontend
- [x] `client/src/ChatView.jsx` — `.dm-actions-row` wrapper, disabled "Mark Ready" button (dot + label) beside "Ask the DM"
- [x] `client/src/Party.jsx` — static `.party-ready-status` line ("Still writing…", gray dot) under level/role
- [x] `client/src/App.css` — `.dm-actions-row`, `.ready-toggle`, `.ready-dot`/`.ready-dot.active`, `.ready-label`/`.ready-label.active`, `.party-ready-status`, `.party-ready-dot`/`.active`, `.party-ready-label`/`.active`

## Verification
Confirmed via Playwright: `.dm-actions-row` renders with both buttons, "Mark Ready" is visible and reports `disabled` true; the Party row shows "Still writing…" with a gray dot beneath level/role. Boxes below are for you to confirm yourself.
- [ ] "Mark Ready" appears next to "Ask the DM," styled like an inert/idle button — clicking it does nothing
- [ ] The Party row shows a third line ("Still writing…" + gray dot) under the other player's level/role
- [ ] Neither element affects "Ask the DM," the message form, or anything else's existing behavior
- [ ] Nothing crashes or looks broken — both are purely decorative additions
