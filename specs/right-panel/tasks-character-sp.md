# Tasks: Character SP

## Data model
- [ ] `server/db/schema.js` — `character_sp` jsonb column
- [ ] Migration generated and applied

## Backend
- [ ] `server/routes/conversations.js` — `POST /main-story` seeds `characterSp` to `{ current: 0, max: 0 }` for both players
- [ ] `server/routes/conversations.js` — `PATCH /:id/sp`, mirroring `PATCH /:id/hp` exactly (partial merge, `max` integer ≥1, `current` integer ≤ `max`, self-only, active-chapter gated)
- [ ] `server/routes/conversations.js` — `GET /` list select includes `characterSp`
- [ ] `server/routes/conversations.js` — `POST /:id/new-chapter` carries `characterSp` over to the new chapter
- [ ] Confirm `POST /:id/respond` is untouched — SP never reaches `generateReply`

## Frontend
- [ ] `client/src/api/conversations.js` — `saveCharacterSp(conversationId, { current, max })`
- [ ] `client/src/NumberBarTracker.jsx` (new) — shared bar + independently click-to-edit numbers + conversationId-reset, extracted from `HpTracker.jsx`
- [ ] `client/src/HpTracker.jsx` — refactored to render `NumberBarTracker` with `label="HP"`, wound-state line kept as HpTracker's own addition
- [ ] `client/src/SpTracker.jsx` (new) — thin wrapper: `NumberBarTracker` with `label="SP"`, `colorClass="hp-neutral"` always, no extra line
- [ ] `client/src/RightPanel.jsx` — renders `SpTracker` directly after `HpTracker`, no new `<hr>` between them
- [ ] `client/src/App.jsx` — derives/passes `mySp` and a save-complete refresh callback
- [ ] `client/src/App.css` — `.hp-bar-fill.hp-neutral` (gray fill color, previously unneeded), small label style for the "HP"/"SP" prefix, `#sp-tracker` layout

## Verification
Boxes below are for you to confirm yourself.
- [ ] A newly created Story shows SP as "SP 0/0" with a gray empty bar for both players, directly beneath the HP tracker, no divider between them
- [ ] HP's numbers row now reads "HP 47/47" (or similar) instead of bare "47/47" — no other HP behavior changed
- [ ] Clicking SP's Current or Max independently opens a small inline number input; Enter/blur saves, Escape cancels
- [ ] Setting SP to a real value (e.g. 8/12) shows a proportionally-filled gray bar — gray regardless of the ratio (test near-empty and near-full)
- [ ] SP numbers never change color, and no state label ever appears beneath them
- [ ] Setting SP's current above max, non-integer, or max to 0/negative is rejected server-side (400) even directly against `PATCH /:id/sp`
- [ ] The SP section is absent for non-Story conversations and read-only on a locked chapter, same as HP
- [ ] Starting a new chapter carries the outgoing chapter's SP forward as the new chapter's starting value
- [ ] Asking the DM never includes SP in any form (verify via the actual system prompt/roster text, not just the DM's narration) — confirm HP's Wound State wiring still works unchanged alongside it
- [ ] The Party panel/modal is unaffected — no SP shown for the other player
