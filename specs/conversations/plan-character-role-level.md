# Plan: Character Role & Level

## Data model
- `conversations` gains one column: `character_details` jsonb, nullable — `{ "<username>": { "role": "<Role>", "level": <int 1-20> } }`, populated once at creation, never updated. Same lifecycle/shape convention as `character_names`, kept separate so nothing that only cares about names has to change.

## Backend: `conversations.js`
- New constant `ROLES = ["Rockerboy", "Solo", "Netrunner", "Tech", "Medtech", "Media", "Exec", "Lawman", "Fixer", "Nomad"]`.
- `POST /main-story` — body gains `characterDetails: { [username]: { role, level } }`.
  - 400s if either configured user is missing a `role` not in `ROLES`, or a `level` that isn't an integer 1-20 (after coercing string input from JSON, same tolerance as the existing modifier/numDice checks elsewhere in this file).
  - Stored as-is (no capitalization needed — role comes from a fixed select, not free text).
  - Included in the inserted row.
- `GET /` (list) — select gains `characterDetails` so the right panel can read it from the already-fetched conversations list, no second round-trip (mirrors how `characterNames` is already threaded through).

## Frontend: API client
- `client/src/api/conversations.js` — `createMainStory(characterNames, characterDetails)` sends both in the POST body.

## Frontend: `NewMainStoryModal.jsx`
- Per player, two more fields alongside the existing name input: a `<select>` for Role (options = the 10 roles, no default selected) and a number `<input type="number" min="1" max="20">` for Level.
- `allFilled` gains: every user has a non-empty role selection and a level that parses to an integer in 1-20.
- On submit, builds `characterDetails` alongside the existing `characterNames` and passes both to `createMainStory`.

## Frontend: `App.jsx` / `RightPanel.jsx`
- `App.jsx` — derives `myCharacterDetails = selectedConversation?.characterDetails?.[session.username]`, passes it to `RightPanel` alongside the existing `myCharacterName`.
- `RightPanel.jsx` — when `myCharacterDetails` is present, renders a small gray italic line "Level {level} {role}" directly beneath `#character-name-header`, still above the existing `<hr>` (the hr keeps separating the whole character-identity block from the dice roller, not splitting name from role/level).

## CSS
- `client/src/App.css` — new rule for the role/level line: small font size, gray, italic, centered (matches the header's centering).

## Backfill (existing Main Story conversations)
- One-off SQL against the local dev DB (and, later, prod once deployed) setting `character_details` for the two existing rows (`Ulath & Wando`, `Alric & Devin`) to arbitrary valid values — not a migration, just a manual data fix since there are only two rows and no app code depends on running it automatically.

## Explicitly out of scope for this pass
- Editing Role/Level after creation (locked forever, same as character name)
- Using Role/Level anywhere else (dice roller, Claude's system prompt, etc.) — display-only for now

## Structure
```
server/
  db/
    schema.js                 (edited: character_details)
    migrations/                (new migration)
  routes/
    conversations.js           (edited: ROLES, validation, list select)
client/
  src/
    api/
      conversations.js         (edited: createMainStory takes characterDetails)
    NewMainStoryModal.jsx       (edited: role/level fields, validation)
    App.jsx                     (edited: derives/passes myCharacterDetails)
    RightPanel.jsx               (edited: renders role/level line)
    App.css                      (edited: role/level line styling)
```
