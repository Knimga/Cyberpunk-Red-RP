# Plan: Visual Restyle

## Data model / Backend
None — pure CSS.

## Frontend: `client/src/index.css`
Replaced with `ui-handoff/reference/index.css` near-verbatim:
- Google Fonts `@import` gains weight 600.
- `:root` custom properties updated to the new token values (see spec Decisions); `--bg-raised` and `--accent-2`/`--accent-2-bg` are new tokens with no prior equivalent.
- `color-scheme: dark` (was `light dark`); the entire `@media (prefers-color-scheme: dark) { :root { ... } }` block is deleted — those values are now just `:root`'s only values.
- `body` gains the two-radial-gradient background wash + `background-attachment: fixed`.
- `h1, h2` gain `text-transform: uppercase; letter-spacing: 0.6px`.
- Everything else (layout rules, `#root`, `code`/`.counter`) unchanged.

## Frontend: `client/src/App.css`
Replaced with `ui-handoff/reference/App.css` near-verbatim (every selector present there takes its values as-is — colors, border-radius, box-shadow, font-weight/transform, and the small set of new `:hover`/`:focus`/`:disabled` rules it adds), with one addition on top:
- The `#messages li.typing-indicator` / `.typing-dots` / `.typing-dots span` / `.typing-dots span:nth-child(2/3)` / `@keyframes typing-bounce` block (absent from the reference, which predates that feature) is carried over unchanged from the current file, reinserted in the same relative position — immediately after `@keyframes spin`, before `#chat form`.
- Nothing else from the current file is dropped — verified by diffing the full selector list of both files; every selector in the current file that isn't the typing-indicator block also appears in the reference.

## Explicitly out of scope for this pass
- Any layout, sizing, or structural JSX change — confirmed zero component files needed touching for the restyle itself (only CSS files).
- The two new "Mark Ready"/party-ready-status elements — those're a separate spec ([ready-status-placeholder.md](ready-status-placeholder.md)) since they're new markup, not a restyle of existing markup.
- Recoloring the SP bar to match the mockup screenshot's cyan flourish — see spec Decisions.

## Structure
```
client/
  src/
    index.css   (replaced with restyled tokens/typography/background wash)
    App.css     (replaced with restyled component values; typing-indicator block carried over unchanged)
```
