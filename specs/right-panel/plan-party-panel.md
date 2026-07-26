# Plan: Party Panel

## Data model
None — no schema changes. Reuses existing `conversations` columns (`characterNames`, `characterDetails`, `avatarImages`, `characterDescriptions`, `characterGear`, and now `characterHp`) already returned by `GET /api/conversations`.

## Backend
No new routes. **Retrofit for live Wound State updates**: `PATCH /:id/hp` in `server/routes/conversations.js` gains one line after its successful `db.update` — `publish(conversationId, { type: "character-updated" })` — reusing the same `publish`/SSE broadcaster already imported and used for message events (`{ type: "created" | "updated" | "deleted" | "generating" | "failed", message? }`; `"character-updated"` extends that union, no `message` field). No other route publishes this — only HP changes drive Party's Wound State, so only `PATCH /:id/hp` needs it.

## Frontend: `client/src/woundState.js` (new, retrofit)
- Extracted from `HpTracker.jsx`: `computeWoundState(current, max)` (four thresholds, `null` if `max` is falsy) and `woundStateColorClass(woundState)` (`{ Healthy: "hp-green", "Lightly Wounded": "hp-green", "Seriously Wounded": "hp-orange", "Mortally Wounded": "hp-red" }`, `null`/`undefined` → `"hp-neutral"`).
- `HpTracker.jsx` now imports both instead of defining them locally; behavior is identical to before, just relocated so `Party.jsx` can use the same implementation instead of a second copy.

## Frontend: `App.jsx`
- Derives `otherUsername` — the one key in `selectedConversation.characterNames` that isn't the current session's own username.
- Derives and passes down to `RightPanel`: `partyCharacterName`, `partyCharacterDetails`, `partyAvatarUrl`, `partyDescription`, `partyGear`, and (retrofit) `partyHp = selectedConversation?.characterHp?.[otherUsername]` (all keyed off `otherUsername`, all `undefined` when there is no other username, e.g. no conversation selected).
- No new SSE subscription here — the live-update mechanism rides on `ChatView.jsx`'s existing one (see Backend, above, and `ChatView.jsx` below).

## Frontend: `ChatView.jsx` (retrofit)
- Its existing `subscribeToEvents(conversationId, ({ type, message }) => { ... })` handler gains one more early-return branch, alongside the existing `"generating"`/`"failed"` ones: `if (type === "character-updated") { onActivity?.(); return; }`. Without this, the generic fallback branch (`else { setMessages((prev) => [...prev, message]); ... }`) would run instead and push `undefined` (there's no `message` on this event type) into the chat message list — this was caught before implementing, not after.
- `onActivity` is already wired to `refreshConversations` from `App.jsx`, so this is the only change needed to make an HP save anywhere refresh every open client's conversation list, which is what feeds `Party.jsx`'s props.

## Frontend: `RightPanel.jsx`
- Renders `<Party>` between the existing character-identity block and the Dice Roller, wrapped in its own `<hr>` on each side.
- Passes the party* props straight through to `<Party>`, including (retrofit) `hp={partyHp}`.

## Frontend: `Party.jsx`
- Props: `characterName`, `characterDetails`, `avatarUrl`, `description`, `gear`, and (retrofit) `hp`. Returns `null` when `characterName`/`characterDetails` are missing (no other player on this conversation, or no conversation selected).
- Renders `<section id="party">`: a `.section-header` "Party" label, then a single clickable `.party-member` row.
- **Retrofit — row layout**: computes `woundState = computeWoundState(hp?.current, hp?.max)` and `colorClass = woundStateColorClass(woundState)` (imported from `woundState.js`). Row structure changes from one centered line to:
  ```jsx
  <div className="party-member" onClick={...}>
    <div className="party-member-info">
      <strong className="party-member-name">{characterName.toUpperCase()}</strong>
      <span className="party-member-level-role">Level {characterDetails.level} {characterDetails.role}</span>
    </div>
    {woundState && <span className={`wound-state ${colorClass}`}>{woundState}</span>}
  </div>
  ```
  (element changed from `<p>` to `<div>` since it now contains block-level children rather than being one line of text).
- Owns `modalOpen` state; clicking the row opens it, rendering `<PartyMemberModal>` with all the same data (still not including `hp` — the modal remains exactly as before, no Wound State shown there) plus an `onClose` handler.

## Frontend: `PartyMemberModal.jsx` (new)
- Props: `characterName`, `characterDetails`, `avatarUrl`, `description`, `gear`, `onClose`.
- Follows the same `.modal-overlay` / `.modal-panel` click-outside-to-close convention as `NewStoryModal.jsx`/`NewChapterModal.jsx` (overlay `onClick={onClose}`, panel `onClick={(e) => e.stopPropagation()}`).
- Layout: header row (name + "Level {level} {role}", single line, top-left) → body (flex row: `.avatar-frame` reused for sizing, image or "No image" placeholder, then a column with Description and Weapons & Gear, each a small header + text) → single "Okay" button.

## CSS
- `client/src/App.css`:
  - `#dice-roller strong, #party .section-header` — shared centered/bold header styling (the header rule was narrowed from `#party strong` to `#party .section-header` specifically so it would stop also matching the row's inner `<strong>` name).
  - `.party-member` — **retrofit**: was a single centered-text line; now `display: flex; justify-content: space-between; align-items: center;` (the two-line name/level-role block on the left, Wound State on the right). Padding/border-radius/hover/cursor-pointer treatment unchanged.
  - `.party-member-info` (new) — `display: flex; flex-direction: column;`, left-aligned, wraps the name + level/role lines.
  - `.party-member-level-role` (new) — smaller/muted text for the second line, sized similarly to `#character-role-level`'s caption treatment elsewhere in the panel.
  - Wound State text reuses the existing `.wound-state`/`.wound-state.hp-green|hp-orange|hp-red` classes from `character-hp.md` as-is; only override needed is `.party-member .wound-state { margin: 0; }` since the base `.wound-state` rule has a `margin-top` meant for stacking beneath `HpTracker`'s own numbers, not for sitting inside this flex row.
  - `.party-member-modal` — fixed 640px width (landscape by construction, height driven by content).
  - `.party-member-modal-header`, `-name`, `-level` — single-line flex row; `-name` reuses `#character-name-header`'s uppercase/glow treatment, `-level` reuses `#character-role-level`'s small italic gray treatment.
  - `.party-member-modal-body`, `-avatar`, `-fields`, `-field-header`, `-field-text` — flex row (avatar left, fields column right); `-avatar` reuses `.avatar-frame` for sizing but overrides hover/cursor since it's not clickable here.

## Explicitly out of scope for this pass
- Editing the other player's character data from this panel/modal — strictly read-only, including HP (no editing the other player's HP from here, same as before).
- Showing the other player's Wound State (or HP) inside `PartyMemberModal.jsx` — the live-updating Wound State lives only in the row, per the request; the modal is unchanged.
- Live SSE push when the other player uploads/edits their avatar/description/gear — still picked up on next conversation-list refetch, same as before. Only HP got the live-push treatment this pass, since that's what was asked for.

## Structure
```
server/
  routes/
    conversations.js             (edited: PATCH /:id/hp publishes "character-updated")
client/
  src/
    woundState.js                 (new: computeWoundState, woundStateColorClass, extracted from HpTracker.jsx)
    HpTracker.jsx                  (edited: imports from woundState.js instead of defining locally)
    Party.jsx                      (edited: hp prop, renders Wound State, two-line left block)
    PartyMemberModal.jsx         (unchanged)
    ChatView.jsx                   (edited: "character-updated" early-return branch calls onActivity)
    RightPanel.jsx                (edited: forwards hp to Party)
    App.jsx                        (edited: derives/passes partyHp)
    App.css                        (edited: .party-member flex row, .party-member-info, .party-member-level-role, .party-member .wound-state)
```
