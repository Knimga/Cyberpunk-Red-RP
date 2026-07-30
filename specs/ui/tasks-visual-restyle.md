# Tasks: Visual Restyle

## Frontend
- [x] `client/src/index.css` replaced with restyled tokens/typography/background wash, dark-only (light/dark media query removed)
- [x] `client/src/App.css` replaced with restyled component values from the handoff reference
- [x] Typing indicator CSS (`#messages li.typing-indicator`, `.typing-dots`, `@keyframes typing-bounce`) preserved and reinserted, unchanged, in its original position

## Verification
Confirmed via Playwright against real data (Vidik & Null Chapter 3): body background is near-black (`rgb(10,11,16)` = `#0a0b10`), character name uses Chakra Petch with the cyan text-shadow glow, icon buttons show sharp 3px corners and glow cyan on hover, no console/page errors. Separately confirmed on a disposable test story (deleted after) that the typing indicator still renders and works correctly under the new theme — dots inherit the new muted `--text` color (`rgb(139,147,167)` = `#8b93a7`) automatically via `currentColor`, no changes needed. Boxes below are for you to confirm yourself.
- [ ] The app renders the new dark theme throughout (sidebar, chat, right panel, all modals) with no light-mode fallback
- [ ] Corners are visibly sharper (2-3px) across buttons, panels, frames, bars
- [ ] Character name / Party member name / party-modal name show the cyan text-shadow glow
- [ ] Hovering primary buttons (Send, Ask the DM, Roll) shows a red glow; hovering icon buttons (Description/Gear/Map) shows a cyan glow
- [ ] The typing indicator (dots + "[name] is typing...") still works and looks visually consistent with the new theme
- [ ] No component appears resized, repositioned, or restructured compared to before — this was a colors/theme-only change
- [ ] The SP bar is still gray regardless of value (flagged as a judgment call — let me know if you actually want it cyan per the mockup screenshot)
