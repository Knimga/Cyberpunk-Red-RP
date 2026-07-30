# Tasks: Map

## Frontend
- [x] `client/src/RightPanel.jsx` — third `.action-item` in `.character-actions-row`: `.icon-button` with `🌐` icon (originally Lucide's `Earth`, reverted to match the UI handoff mockup exactly — see [character-description.md](character-description.md)'s Decisions), "Map" caption
- [x] `client/src/MapModal.jsx` (new) — overlay + `.modal-panel.map`, `<h2>Map</h2>`, `.map-image`, click-outside-to-close
- [x] `client/src/RightPanel.jsx` — `mapOpen` state, Map button enabled with `onClick`, renders `MapModal` conditionally
- [x] `client/src/App.css` — `.modal-panel.map` (width: auto), `.map-image` (819px wide, height auto, gray border, border-radius)

## Verification
Confirmed via Playwright on a disposable test story (deleted afterward, real stories untouched): clicking "Map" opens a modal containing the image at 819px rendered width (vs. 1024px native — an 80% reduction) with a visible border; clicking outside the modal closes it; the other two buttons (Description, Gear) are unaffected. Boxes below are for you to confirm yourself.
- [ ] Clicking "Map" opens a modal showing the map image
- [ ] The image is visibly smaller than full native resolution, not pixelated/blown up
- [ ] A gray border/frame is visible around the image
- [ ] Clicking outside the modal closes it
- [ ] The modal doesn't interfere with Description/Weapons & Gear's own modals opening independently
