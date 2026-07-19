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
- Behavior is unchanged from the original `CharacterDescription.jsx`, just parameterized: collapsed button showing `label`; expanded textarea (`maxLength={500}`) pre-filled with `value`, live "`{count} / 500`" indicator, Cancel (discards draft, collapses) / Save (calls `onSave(conversationId, draft)`, collapses and calls `onSaved()` on success, shows inline error and stays expanded on failure).
- CSS hooks move from the single id `#character-description` to a reusable class `.character-text-field` (and `.character-text-field.expanded`), since there are now two instances on the page at once.

## Frontend: `RightPanel.jsx` / `App.jsx`
- `App.jsx` — derives `myGear = selectedConversation?.characterGear?.[session.username]`, passes it and `refreshConversations` (as `onGearSaved`) to `RightPanel`, alongside the existing `myDescription`/`onDescriptionSaved`.
- `RightPanel.jsx` — renders two `<CharacterTextField>` instances back to back, right after `<AvatarUpload>`: Description first, Weapons & Gear directly beneath it, both still inside the `myCharacterName &&` block, before the closing `<hr>`.

## CSS
- `client/src/App.css` — selectors renamed from `#character-description`/`.description-toggle`/`.description-meta`/`.description-actions` to class-based equivalents (`.character-text-field`, `.field-toggle`, `.field-meta`, `.field-actions`) so the same rules apply to both instances. Visual styling unchanged from the original Description field.

## Explicitly out of scope for this pass
- Autosave / save-on-blur
- Showing the other player's fields to you (each player only ever sees/edits their own, same as the avatar)
- Any rich text / formatting — plain text only, same as everything else in this app
- A third/further text field beyond these two (not requested)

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
  src/
    api/
      conversations.js           (edited: saveCharacterGear)
    CharacterTextField.jsx        (renamed from CharacterDescription.jsx, generalized)
    RightPanel.jsx                 (edited: renders two CharacterTextField instances)
    App.jsx                        (edited: derives/passes myGear)
    App.css                        (edited: class-based selectors, shared by both fields)
```
