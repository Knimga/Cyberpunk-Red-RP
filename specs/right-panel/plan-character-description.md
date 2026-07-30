# Plan: Character Physical Description & Weapons/Gear

## Data model
- `conversations` gains two columns: `character_descriptions` and `character_gear`, both jsonb, nullable — `{ "<username>": "<text, ≤500 chars>" }`. Mutable, same lifecycle as `avatar_images` (set/overwritten any time, not locked).

## Backend: `conversations.js`
- Constant renamed/reduced: `MAX_TEXT_FIELD_LENGTH = 500` (was `MAX_DESCRIPTION_LENGTH = 1000`), shared by both fields.
- `PATCH /:id/description` — unchanged shape, now validates against `MAX_TEXT_FIELD_LENGTH`.
- `PATCH /:id/gear` — identical to `/:id/description`: body `{ gear }`, fetches the conversation (404 if missing, 400 if not `isMainStory`), 400s if not a string or over `MAX_TEXT_FIELD_LENGTH`, read-modify-writes `characterGear[req.user.username]`, returns `{ characterGear }`.
- `GET /` (list) — select also gains `characterGear`.

## Backend: `/:id/respond` + `claude.js`
- `/:id/respond` — select also fetches `characterGear`, passes it as a fifth argument to `generateReply`.
- `generateReply(history, characterNames, characterDetails, characterDescriptions, characterGear)` — new fifth parameter.
- `buildPlayerRoster` gains a `characterGear` parameter and appends a second optional block (only for players who have one saved), same shape as the descriptions block:
  ```
  Weapons & Gear:
  - <name>: <text>
  ```
- `server/config/dm-system-prompt.txt` — broaden the existing physical-description instruction to also mention letting a character's listed weapons/gear inform the scene and NPC reactions.

## Frontend: API client
- `client/src/api/conversations.js` — `saveCharacterGear(conversationId, gear)` → `PATCH /:id/gear`, alongside the existing `saveCharacterDescription`.

## Frontend: `CharacterTextField.jsx` (renamed/generalized from `CharacterDescription.jsx`)
- Props: `conversationId`, `label` (e.g. "Description" / "Weapons & Gear"), `placeholder`, `value` (current saved text or undefined), `onSave` (the specific save function to call — `saveCharacterDescription` or `saveCharacterGear`), `onSaved`.
- Collapsed button showing `label`; expanded textarea (`maxLength={500}`) pre-filled with `value`, live "`{count} / 500`" indicator, Cancel (discards draft, closes) / Save (calls `onSave(conversationId, draft)`, closes and calls `onSaved()` on success, shows inline error and stays open on failure).
- CSS hooks move from the single id `#character-description` to a reusable class `.character-text-field` (and `.character-text-field.expanded`), since there are now two instances on the page at once.

### Retrofit: modal instead of inline expand
All internal state (`expanded`/`draft`/`saving`/`error`, the `expand`/`cancel`/`save` handlers) is unchanged — only the JSX structure changes:
- The component no longer branches into two mutually-exclusive returns (collapsed *or* expanded). It always renders `<div className="character-text-field"><button className="field-toggle">{label}</button>{expanded && (...modal...)}</div>` — the toggle button is a permanent sibling of the modal, not replaced by it. **First attempt got this wrong**: an early `if (!expanded) return <button-only>; return <modal-only>;` structure made the button disappear while its own modal was open, since the two branches were mutually exclusive returns rather than siblings. Fixed by always rendering the button and conditionally rendering the modal alongside it.
- The modal itself: `<div className="modal-overlay" onClick={cancel}><div className="modal-panel wide" onClick={(e) => e.stopPropagation()}>`, with an `<h2>{label}</h2>`, then the textarea/`.field-meta` counter/error/`.field-actions` Cancel-Save directly as children of `.modal-panel` (no extra wrapper div needed — `.character-text-field textarea` etc. still match via descendant combinator, since the outer `.character-text-field` div remains an ancestor regardless of DOM depth).
- **Sized up** (follow-up request: "make the modals bigger"): `.modal-panel wide` (600px, existing class shared with `NewChapterModal.jsx`) instead of the bare 360px default; `.character-text-field textarea`'s `min-height` raised from `110px` (sized for sitting inline in the 280px-wide right panel) to `320px` (matching `.chapter-summary-textarea`'s size, since the textarea now lives in a similarly-sized wide modal).
- `.character-text-field.expanded { display: block; }` is now dead — nothing renders that class combination since collapsed/expanded are siblings, not alternate states of the same wrapper — and was removed.
- Clicking the overlay behaves like Cancel (discards the draft, closes) — same convention as every other modal in this app.

### Retrofit: icon-button row (first `lucide-react`, then reverted to emoji)
- `CharacterTextField.jsx` gains two new props: `icon` and `buttonLabel` (the short caption shown under the button — distinct from `label`, which still titles the modal).
- The toggle control's JSX changes from a single text button to:
  ```jsx
  <div className="action-item">
    <button type="button" className="icon-button" onClick={expand}>
      <span className="icon-emoji">{icon}</span>
    </button>
    <span className="action-label">{buttonLabel}</span>
  </div>
  ```
  This replaces the old `<div className="character-text-field"><button className="field-toggle">{label}</button>` collapsed markup — the modal (still conditionally rendered alongside) is unaffected by this change and keeps using `label` for its `<h2>`.
- `field-toggle`/`character-text-field` (the collapsed-state class names) become unused once both call sites switch to `action-item`/`icon-button` — removed along with their CSS.
- **Sub-retrofit: `lucide-react` → emoji.** First pass installed `lucide-react` and passed `icon` as a component reference (`<Icon size={22} />`), specifically for its `stroke="currentColor"` color-inheritance. Once the UI handoff mockup showed this exact row using plain emoji instead, and the tradeoff (matching the mockup exactly vs. keeping color-responsive icons that only resemble it) was confirmed, `icon` became a plain string rendered directly in a `.icon-emoji` span, and `lucide-react` was uninstalled (`npm uninstall lucide-react`) since nothing else in the app used it.

## Frontend: `RightPanel.jsx` / `App.jsx`
- `App.jsx` — derives `myGear = selectedConversation?.characterGear?.[session.username]`, passes it and `refreshConversations` (as `onGearSaved`) to `RightPanel`, alongside the existing `myDescription`/`onDescriptionSaved`.
- `RightPanel.jsx` — renders `<CharacterTextField>` for Description (`icon="📝"`, `label="Description"`, `buttonLabel="Description"`) and Weapons & Gear (`icon="💼"`, `label="Weapons & Gear"`, `buttonLabel="Gear"`), plus the Map placeholder (see [character-map.md](character-map.md)), all three wrapped in one `<div className="character-actions-row">` right after `<AvatarUpload>`, inside the `myCharacterName &&` block, before the closing `<hr>`.

## CSS
- `client/src/App.css` — selectors renamed from `#character-description`/`.description-toggle`/`.description-meta`/`.description-actions` to class-based equivalents (`.character-text-field`, `.field-toggle`, `.field-meta`, `.field-actions`) so the same rules apply to both instances. Visual styling unchanged from the original Description field.
- **Retrofit (modal)**: no CSS changes at all for the modal conversion. `.modal-overlay`/`.modal-panel` already exist and are reused as-is; `.character-text-field`/`.character-text-field.expanded`/`.field-toggle`/`.field-meta`/`.field-actions` all keep being used exactly as before, just nested one level deeper (inside `.modal-panel` instead of directly in `#right-panel`) — see the Frontend section above.
- **Retrofit (icon-button row)**:
  - `.character-actions-row { display: flex; justify-content: center; gap: 16px; }` — the new row wrapper, replacing `.character-text-field`'s old `display: flex; justify-content: center;` (removed — that rule existed to center one button and is no longer needed now that the row itself handles layout for all three).
  - `.action-item { display: flex; flex-direction: column; align-items: center; gap: 4px; }` — one icon button + its caption.
  - `.icon-button { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 8px; border: 1px solid var(--border, #444); background: none; color: inherit; cursor: pointer; }`, with a `:hover` background matching the app's existing hover treatment and a `:disabled` state (reduced opacity, `cursor: not-allowed`, no hover background) for the Map placeholder.
  - `.action-label { font-size: 11px; opacity: 0.8; }` — the small caption beneath each button.
  - `.field-toggle` is removed (dead — nothing renders it once both `CharacterTextField` instances use `.icon-button` instead).

## Explicitly out of scope for this pass
- Autosave / save-on-blur
- Showing the other player's fields to you (each player only ever sees/edits their own, same as the avatar)
- Any rich text / formatting — plain text only, same as everything else in this app
- A fourth text field, or any real functionality for the Map button (see [character-map.md](character-map.md) — intentionally a placeholder)

## Structure
```
server/
  config/
    dm-system-prompt.txt        (edited: broadened NPC-reaction instruction)
  db/
    schema.js                   (edited: character_gear)
    migrations/                  (new migration)
  lib/
    claude.js                    (edited: characterGear param, second roster block)
  routes/
    conversations.js             (edited: MAX_TEXT_FIELD_LENGTH rename+reduce, PATCH /:id/gear, list select, /:id/respond fetch)
client/
  package.json                    (edited: lucide-react added, then removed once nothing used it)
  src/
    api/
      conversations.js           (edited: saveCharacterGear)
    CharacterTextField.jsx        (renamed from CharacterDescription.jsx, generalized; retrofit: modal, then icon-button)
    RightPanel.jsx                 (edited: renders two CharacterTextField instances, then wraps them + Map placeholder in .character-actions-row)
    App.jsx                        (edited: derives/passes myGear)
    App.css                        (edited: class-based selectors, shared by both fields; retrofit: .character-actions-row/.action-item/.icon-button/.action-label)
```
