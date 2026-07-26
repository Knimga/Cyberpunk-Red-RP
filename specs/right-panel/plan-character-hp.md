# Plan: Character HP

## Data model
- `conversations` gains one column: `character_hp` jsonb, nullable at the column level (for pre-existing rows created before this migration) but always populated per-username from the moment a Story exists — `{ "<username>": { "current": <int>, "max": <int> } }`.

## Backend: `conversations.js`
- `POST /main-story` — insert values gain `characterHp: { [userA.username]: { current: 0, max: 0 }, [userB.username]: { current: 0, max: 0 } }`, seeded for both players alongside `characterNames`/`characterDetails`.
- `PATCH /:id/hp` — body `{ current?, max? }` (at least one required).
  - Fetches the conversation (`characterHp`, `isMainStory`, `storyId`, `createdAt`); 404 if missing, 400 if not `isMainStory`.
  - `assertActiveChapter` gate (same as description/gear).
  - Merges the submitted field(s) onto `conversation.characterHp?.[req.user.username] ?? { current: 0, max: 0 }` (the fallback only matters for rows that predate this migration).
  - Validates the merged result: `max` must be an integer ≥ 1; `current` must be an integer, ≤ `max`.
  - Writes `{ ...characterHp, [username]: merged }` back; returns `{ characterHp }`.
- `GET /` (list) — select gains `characterHp`.
- `POST /:id/new-chapter` — new chapter's insert values gain `characterHp: conversation.characterHp` (carryover, same as `avatarImages`/`characterDescriptions`/`characterGear` — whatever the outgoing chapter has, including still-0/0, becomes the new chapter's starting value).
- `POST /:id/respond` — select gains `characterHp`; passed straight through as a new argument to `generateReply` (the route handler does no wound-state computation itself — that stays inside `claude.js`, next to where it's consumed).

## Backend: `lib/claude.js`
- New pure function `computeWoundState(current, max)` → `"Healthy" | "Lightly Wounded" | "Seriously Wounded" | "Mortally Wounded"`, or `null` if `max === 0` (the creation-time default / not-yet-configured sentinel) or either input is missing.
- `buildPlayerRoster` gains a `characterHp` parameter (the raw `{ username: { current, max } }` map) and computes `characterWoundStates` internally via `computeWoundState` before appending it with `formatFieldBlock("Wound State", characterNames, characterWoundStates)`, alongside the existing Descriptions/Weapons & Gear blocks. Kept inside `buildPlayerRoster` rather than passed in pre-computed, since `computeWoundState` already lives in this file — no reason to make callers do that mapping themselves.
- `generateReply` gains a matching `characterHp = null` parameter, threaded through to `buildPlayerRoster`.

## Frontend: API client
- `client/src/api/conversations.js` — `saveCharacterHp(conversationId, { current, max })` → `PATCH /:id/hp` (caller passes only the field(s) being changed).

## Frontend: `HpTracker.jsx` (new)
- Props: `conversationId`, `hp` (`{ current, max }`, defaults to `{ current: 0, max: 0 }` if somehow absent), `onSaved` (triggers `refreshConversations`).
- `computeWoundState(current, max)` — mirrors the backend version (see Decisions in the spec on why client/server duplicate this); returns `null` when `max === 0`. **Retrofit**: originally a local function in this file, moved to shared `client/src/woundState.js` once `Party.jsx` needed it too — see [plan-party-panel.md](plan-party-panel.md).
- Always renders the bar and both numbers — no separate unset/"Set HP" mode, since real (if default 0/0) values exist from creation. When `computeWoundState` returns `null` (i.e. `max === 0`): bar shows its empty track with no colored fill, numbers render in a neutral/muted color, and no Wound State label is rendered at all (not even a placeholder). Otherwise: proportional-fill bar, numbers colored to match, Wound State label rendered — all per `computeWoundState`'s result.
- Current and Max are each independently click-to-edit: click swaps that number for a small auto-focused `<input type="number">`, Enter/blur saves via `saveCharacterHp`, Escape cancels.
- Resets any in-progress edit / error on `conversationId` change, per this project's established stale-state-on-switch fix (see `AvatarUpload.jsx`/`CharacterTextField.jsx`/`DiceRoller.jsx`).

## Frontend: `RightPanel.jsx` / `App.jsx`
- `App.jsx` — derives `myHp = selectedConversation?.characterHp?.[session.username]`, passes it and `refreshConversations` (as `onHpSaved`) to `RightPanel`.
- `RightPanel.jsx` — renders `<HpTracker>` immediately after `<AvatarUpload>` (before the Description field), wrapped in its own trailing `<hr>`.

## CSS
- `client/src/App.css`:
  - `.hp-bar-track` — 250px wide, thin, rounded corners, muted background.
  - `.hp-bar-fill` — rounded corners, width set inline per current/max ratio, background color per Wound State (green/orange/red).
  - `.hp-numbers` — centered beneath the bar, color matching the fill's Wound State color (or neutral/muted gray at 0/0); `.hp-number` — inline click target; `.hp-number-input` — small inline number input matching the sidebar's `.rename-input` sizing.
  - `.wound-state` — small text beneath the numbers, color per state (light green / light orange / pink); not rendered at all at 0/0.

## Explicitly out of scope for this pass
- SP (Stamina Points) — mentioned in the section header/intro but explicitly deferred: "Let's do just HP first."
- Any automatic HP change from dice rolls or DM narration — purely manual, player-driven updates.

**No longer out of scope** (both were listed here originally, both later built — see [plan-party-panel.md](plan-party-panel.md)): showing the other party member's Wound State in the Party panel, and live SSE push so that change appears immediately rather than on next refetch.

## Structure
```
server/
  db/
    schema.js                   (edited: character_hp)
    migrations/                  (new migration)
  lib/
    claude.js                    (edited: computeWoundState, buildPlayerRoster/generateReply gain characterWoundStates)
  routes/
    conversations.js             (edited: PATCH /:id/hp, list select, new-chapter carryover, /:id/respond wiring)
client/
  src/
    api/
      conversations.js           (edited: saveCharacterHp)
    HpTracker.jsx                 (new)
    RightPanel.jsx                 (edited: renders HpTracker after AvatarUpload)
    App.jsx                        (edited: derives/passes myHp)
    App.css                        (edited: .hp-bar-*, .hp-numbers, .wound-state, .hp-set-prompt)
```
