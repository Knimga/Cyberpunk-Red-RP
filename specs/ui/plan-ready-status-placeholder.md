# Plan: "Mark Ready" / Party Ready Status (visual placeholder)

## Data model / Backend
None.

## Frontend: `client/src/ChatView.jsx`
- The existing `{conversationId && (<button ...>Ask the DM</button>)}` block is wrapped in a new `<div className="dm-actions-row">`, with a second, disabled button added alongside it:
  ```jsx
  {conversationId && (
    <div className="dm-actions-row">
      <button type="button" onClick={handleAskDm} disabled={!dmCanRespond || awaitingReply}>
        {awaitingReply ? "Asking the DM..." : "Ask the DM"}
      </button>
      <button type="button" className="ready-toggle" disabled>
        <span className="ready-dot" />
        <span className="ready-label">Mark Ready</span>
      </button>
    </div>
  )}
  ```
  No new state, no new props, no handler.

## Frontend: `client/src/Party.jsx`
- A third line added inside `.party-member-info`, after the level/role line:
  ```jsx
  <span className="party-ready-status">
    <span className="party-ready-dot" />
    <span className="party-ready-label">Still writing…</span>
  </span>
  ```
  Static — not derived from any prop.

## CSS
- `client/src/App.css`:
  - `.dm-actions-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }`
  - `.ready-toggle` — idle-state button chrome (border/color from `--border`/`--text`), `disabled` gets the same dim treatment as `.icon-button:disabled`.
  - `.ready-dot` (8px circle, `#444a5c`, no glow) / `.ready-dot.active` (fill `#7cf3ff`, stacked glow per the handoff's documented token) — unused for now, written for later.
  - `.ready-label` / `.ready-label.active` (bold cyan pill) — unused for now, written for later.
  - `.party-ready-status` — small flex row, muted, uppercase, matching the mockup's partner-status line sizing.
  - `.party-ready-dot` (7px circle, same default/`.active` pair as `.ready-dot` at the smaller size) / `.party-ready-label` (same default/`.active` pair as `.ready-label`).

## Explicitly out of scope for this pass
- Any real readiness state, propagation between players, or persistence — this is styling-only scaffolding for a feature that doesn't exist yet.
- Toggling `.active` on either element from any real interaction.

## Structure
```
client/
  src/
    ChatView.jsx   (edited: .dm-actions-row wrapper, disabled Mark Ready button)
    Party.jsx      (edited: static party-ready-status line)
    App.css        (edited: .dm-actions-row, .ready-*, .party-ready-*)
```
