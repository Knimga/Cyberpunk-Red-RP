# Plan: Map

## Data model
None. `public/cyberpunk-red-map.jpg` is a static asset, served directly by Vite from `client/public/` — no upload, no per-conversation association, no database column.

## Backend
None.

## Frontend: `MapModal.jsx` (new)
- Props: `onClose`.
- `<div className="modal-overlay" onClick={onClose}><div className="modal-panel map" onClick={(e) => e.stopPropagation()}><img src="/cyberpunk-red-map.jpg" alt="Map" className="map-image" /></div></div>` — same overlay/stopPropagation/click-outside-to-close convention as every other modal in this app (`PartyMemberModal.jsx`, `NewStoryModal.jsx`, etc.). No footer/action buttons, and no `<h2>` title (removed — the image is self-labeled "NIGHT CITY 2045" and the triggering button is already captioned "Map") — a pure image viewer, closed only by clicking outside.

## Frontend: `RightPanel.jsx`
- Gains one `useState` (`mapOpen`, default `false`) — the Map action-item's button loses `disabled` and gains `onClick={() => setMapOpen(true)}`.
- Renders `{mapOpen && <MapModal onClose={() => setMapOpen(false)} />}` alongside the `.character-actions-row`.

## CSS
- `client/src/App.css`:
  - `.modal-panel.map { width: auto; }` — overrides the base `.modal-panel`'s fixed `360px` so the panel sizes to the image instead.
  - `.map-image { display: block; width: 819px; max-width: 100%; height: auto; border: 1px solid var(--border, #444); border-radius: 6px; margin-top: 4px; }` — `819px` = `1024 × 0.8` rounded; `height: auto` preserves the image's own aspect ratio rather than hardcoding both dimensions.
  - `.icon-button:disabled`/opacity rule no longer applies to the Map button once it's enabled — no CSS change needed there, just the JSX losing the `disabled` attribute.

## Explicitly out of scope for this pass
- Any interactivity on the map itself (zoom, pan, pins/markers)
- Uploading or changing the map image from the UI — it's a static file in `public/`, swapped by editing the repo
- Any per-conversation or per-story association — one map, shared by everyone, same for every conversation

## Structure
```
client/
  public/
    cyberpunk-red-map.jpg    (new, already added)
  src/
    MapModal.jsx               (new)
    RightPanel.jsx              (edited: mapOpen state, enables the Map button, renders MapModal)
    App.css                     (edited: .modal-panel.map, .map-image)
```
