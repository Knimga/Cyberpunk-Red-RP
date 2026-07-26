# Plan: Character SP

## Data model
- `conversations` gains one column: `character_sp` jsonb, nullable at the column level, shaped identically to `character_hp` — `{ "<username>": { "current": <int>, "max": <int> } }`, always populated per-username from Story creation onward.

## Backend: `conversations.js`
- `POST /main-story` — insert values gain `characterSp`, seeded the same way as `characterHp`: `{ current: 0, max: 0 }` for both players.
- `PATCH /:id/sp` — identical shape to `PATCH /:id/hp` (see `server/routes/conversations.js`'s existing route): partial `{ current?, max? }`, `isMainStory`/`assertActiveChapter` gates, merges onto the existing per-username value (fallback `{ current: 0, max: 0 }`), validates `max` integer ≥1 and `current` integer ≤ `max`, self-only, writes back, returns `{ characterSp }`.
- `GET /` (list) — select gains `characterSp`.
- `POST /:id/new-chapter` — new chapter's insert values gain `characterSp: conversation.characterSp` (carryover, same as `characterHp` and the other character fields).
- `POST /:id/respond` — **no change**. SP is never read here, never passed to `generateReply` — there is nothing to withhold-but-derive the way HP's Wound State is; SP simply never enters the LLM path at all.

## Backend: `lib/claude.js`
No changes. SP has no `formatFieldBlock` entry, no computed state, nothing analogous to `computeWoundState` — it isn't part of the roster at all.

## Frontend: API client
- `client/src/api/conversations.js` — `saveCharacterSp(conversationId, { current, max })` → `PATCH /:id/sp`, mirroring `saveCharacterHp`.

## Frontend: shared component extraction — `NumberBarTracker.jsx` (new)
`HpTracker.jsx` already has everything SP needs (bar track/fill, independently click-to-edit current/max numbers, conversationId-reset effect, error display) except the Wound-State line and the color thresholds. Rather than duplicating ~70 lines in a new file, that shared machinery is extracted into `NumberBarTracker.jsx`:
- Props: `conversationId`, `label` (`"HP"` | `"SP"`), `value` (`{ current, max }`), `colorClass` (caller-computed — `HpTracker` passes the wound-state-derived class, `SpTracker` always passes `"hp-neutral"`), `saveFn` (`saveCharacterHp` or `saveCharacterSp`), `onSaved`.
- Owns: the bar (`.hp-bar-track` / `.hp-bar-fill {colorClass}`, fill % from `value`), the numbers row (`.hp-numbers`, `{label} {current}/{max}`, each independently click-to-edit exactly as today), its own `editingField`/`draft`/`error` state and the conversationId-reset effect, and the `[role="alert"]` error line.
- Does **not** own any state-label line (Wound State or otherwise) — that stays the caller's responsibility, rendered as a sibling after `<NumberBarTracker>`, since SP has no equivalent line at all.

## Frontend: `HpTracker.jsx` (edited)
- Computes `woundState`/`colorClass` exactly as today, but now renders `<NumberBarTracker conversationId={conversationId} label="HP" value={hp} colorClass={colorClass} saveFn={saveCharacterHp} onSaved={onSaved} />` followed by its own `{woundState && <p className={\`wound-state ${colorClass}\`}>{woundState}</p>}`.
- Net effect visible to the user: the numbers row now reads "HP 47/47" instead of "47/47" — everything else about HP's behavior is unchanged.

## Frontend: `SpTracker.jsx` (new)
- Props: `conversationId`, `sp` (`{ current, max }`), `onSaved`.
- Thin wrapper: `<section id="sp-tracker"><NumberBarTracker conversationId={conversationId} label="SP" value={sp ?? { current: 0, max: 0 }} colorClass="hp-neutral" saveFn={saveCharacterSp} onSaved={onSaved} /></section>` — no state-label line, no color logic of its own.

## Frontend: `RightPanel.jsx` / `App.jsx`
- `RightPanel.jsx` — renders `<SpTracker>` immediately after `<HpTracker>`, both still inside the same single `hr`-wrapped block beneath the avatar (no new `<hr>` between them).
- `App.jsx` — derives `mySp = selectedConversation?.characterSp?.[session.username]`, passes it and `refreshConversations` (as `onSpSaved`) to `RightPanel`, which forwards both to `SpTracker`.

## CSS
- `client/src/App.css`:
  - `.hp-bar-fill.hp-neutral { background-color: gray; }` — new rule. Previously unneeded: HP's own neutral (0/0) state always renders at 0% fill width, so its color never showed. SP's bar is neutral *and* has a real proportional fill once set, so the neutral fill color needs to actually exist now.
  - A small `.hp-label` (or similar) class for the "HP"/"SP" prefix span inside `.hp-numbers` — muted/smaller than the numbers themselves so the numbers stay the visual focus, consistent with e.g. `#character-role-level`'s small-caption treatment elsewhere in the panel.
  - `#sp-tracker` — same `display:flex; flex-direction:column; align-items:center;` as `#hp-tracker`, no margin/hr of its own (it sits directly beneath `#hp-tracker` inside the same section).

## Explicitly out of scope for this pass
- Any color, threshold, or narrative-state concept for SP — it is a plain counter, permanently gray, by explicit request.
- Sending SP (raw or derived) to the LLM in any form.
- Showing the other party member's SP in the Party panel/modal — same out-of-scope reasoning as HP.

## Structure
```
server/
  db/
    schema.js                   (edited: character_sp)
    migrations/                  (new migration)
  routes/
    conversations.js             (edited: seed on main-story, PATCH /:id/sp, list select, new-chapter carryover — /:id/respond untouched)
client/
  src/
    api/
      conversations.js           (edited: saveCharacterSp)
    NumberBarTracker.jsx          (new, shared by HpTracker and SpTracker)
    HpTracker.jsx                 (edited: uses NumberBarTracker, adds "HP" label)
    SpTracker.jsx                 (new)
    RightPanel.jsx                 (edited: renders SpTracker after HpTracker, no hr between)
    App.jsx                        (edited: derives/passes mySp)
    App.css                        (edited: .hp-bar-fill.hp-neutral, .hp-label, #sp-tracker)
```
