# Tasks: Character Physical Description & Weapons/Gear

## Data model
- [x] `server/db/schema.js` — `character_gear` jsonb column
- [x] Migration generated and applied locally

## Backend
- [x] `MAX_TEXT_FIELD_LENGTH = 500` replaces `MAX_DESCRIPTION_LENGTH = 1000`, shared by both fields
- [x] `PATCH /api/conversations/:id/description` — now validates against 500
- [x] `PATCH /api/conversations/:id/gear` — mirrors `/:id/description`
- [x] `GET /api/conversations` — list select includes `characterGear`
- [x] `POST /:id/respond` — fetches `characterGear`, passes to `generateReply`
- [x] `server/lib/claude.js` — `buildPlayerRoster` takes `characterGear`, appends a Weapons & Gear block
- [x] `server/config/dm-system-prompt.txt` — broadened to cover gear as well as physical description

## Frontend
- [x] `client/src/api/conversations.js` — `saveCharacterGear(conversationId, gear)`
- [x] `client/src/CharacterTextField.jsx` — generalized from `CharacterDescription.jsx` (label/placeholder/value/onSave props), 500-char limit
- [x] `client/src/RightPanel.jsx` — renders Description then Weapons & Gear, both after `AvatarUpload`
- [x] `client/src/App.jsx` — derives/passes `myGear` and a save-complete refresh callback
- [x] `client/src/App.css` — class-based selectors shared by both fields

## Verification
Confirmed via Playwright: both fields render in order (Description, then Weapons & Gear) directly beneath the avatar frame; Description's counter caps at "500 / 500"; Weapons & Gear behaves identically — collapsed by default, expands to an empty textarea, saves, collapses, and the saved text persists on re-expand; saving Gear doesn't touch Description's (still empty) and vice versa. Confirmed via curl directly against both `PATCH` endpoints: a 505-character body 400s on both routes with the correct field name in the message, and a non-Main-Story conversation 400s on `/gear` the same way `/description` already did. Confirmed both fields actually reach Claude: created a throwaway Main Story with one player having both a description and gear saved and the other having neither, triggered a real "Ask the DM" call, and inspected the exact system-prompt text sent — both blocks appeared correctly, and the player with neither field was correctly omitted from both. Two things worth noting from this pass: my first two attempts at the Playwright save-then-collapse check reported a false failure — both times traced to the test script itself moving on before a state update settled, not a real bug (confirmed by re-running with more generous waits, and separately via curl). Also, while verifying I found `Alric & Devin`'s description now holds real content — you must have tried the field yourself already — so I made sure not to touch it while resetting my own test data on `Ulath & Wando`; your other real Main Story conversation's avatar (~1MB, a real portrait) was similarly left untouched. Boxes below are for you to confirm yourself.
- [ ] Description's limit is now 500, enforced client- and server-side
- [ ] Weapons & Gear behaves identically to Description: collapsed by default, expand/edit/counter/Cancel/Save, 500-char limit client- and server-side
- [ ] Saving one field doesn't affect the other
- [ ] Both fields persist independently and correctly per player
- [ ] Both fields are absent for non-Main-Story conversations
- [ ] Asking the DM reflects both saved fields in the system prompt sent to Claude (verified directly)

## Retrofit: modal instead of inline expand
- [x] `client/src/CharacterTextField.jsx` — expanded state renders inside `.modal-overlay`/`.modal-panel` with an `<h2>{label}</h2>`, wrapping the existing (unchanged) textarea/counter/error/Cancel-Save content
- [x] Clicking outside the modal panel (the overlay) cancels — same as clicking Cancel
- [x] No CSS changes required for the base conversion — confirmed the existing `.character-text-field`/`.field-toggle`/`.field-meta`/`.field-actions` rules still render correctly nested inside `.modal-panel`

## Follow-up fixes (same retrofit, found via review)
- [x] Bug: the toggle button was hidden while its own modal was open (mutually-exclusive collapsed/expanded returns) — fixed by always rendering the button, with the modal as a conditional sibling, not a replacement
- [x] Sizing: modal panel widened to `.modal-panel.wide` (600px) and textarea `min-height` raised to 320px, so more text is visible at once
- [x] Removed now-dead `.character-text-field.expanded { display: block; }` CSS rule

## Verification (retrofit)
Confirmed via Playwright on a disposable test story: both "Description" and "Weapons & Gear" toggle buttons remain visible in the right panel while either modal is open; the modal panel measures ~650×459 (browser-clamped from the 600px CSS width) with a 320px-tall textarea; Save persists and closes, re-opening shows the saved text; clicking outside the panel closes without saving; opening Weapons & Gear shows its own independent empty textarea, unaffected by Description's saved value. Test story was deleted afterward; real stories (Vidik & Null, Bilvo & Globchob) were left untouched. Boxes below are for you to confirm yourself.
- [ ] Clicking "Description" or "Weapons & Gear" opens a modal (dimmed overlay, centered panel), not an inline expand in the right panel
- [ ] Both toggle buttons stay visible in the right panel while a modal is open
- [ ] The modal is noticeably larger than before — comfortable to read/write a long entry in
- [ ] The modal shows the field's current saved value, editable, with the same 500-char counter and limit as before
- [ ] Save persists and closes the modal; Cancel discards and closes; clicking outside the panel also discards and closes
- [ ] Description and Weapons & Gear each open their own independent modal — editing one doesn't affect the other
- [ ] Everything else about the fields (server validation, persistence, DM roster wiring, absence on non-Story conversations) is unchanged

## Retrofit: icon-button row
- [x] `npm install lucide-react` in `client/` (later reverted — see below)
- [x] `client/src/CharacterTextField.jsx` — new `icon`/`buttonLabel` props; toggle control renders as `.action-item` (`.icon-button` with the icon, `.action-label` caption beneath), modal unchanged (still titled by `label`)
- [x] `client/src/RightPanel.jsx` — Description (`ScrollText`) and Weapons & Gear (`Briefcase`, caption "Gear") plus the Map placeholder (see tasks-character-map.md) wrapped in one `.character-actions-row`
- [x] `client/src/App.css` — `.character-actions-row`, `.action-item`, `.icon-button` (+ `:hover`/`:disabled`), `.action-label`; removed dead `.field-toggle` and the old centering rule on `.character-text-field`

## Retrofit: lucide-react → emoji (matching the UI handoff mockup exactly)
- [x] `client/src/CharacterTextField.jsx` — `icon` is now a plain string rendered in `.icon-emoji`, not a component
- [x] `client/src/RightPanel.jsx` — Description/Gear/Map now pass `"📝"`/`"💼"`/`"🌐"` instead of `ScrollText`/`Briefcase`/`Earth`
- [x] `client/src/App.css` — new `.icon-emoji` (font-size for the glyph); `.icon-button`'s own color/hover rules are now purely decorative for the button chrome, no longer affecting the icon itself
- [x] `npm uninstall lucide-react` — confirmed nothing else in the app imported it

## Verification (icon-button row)
Confirmed via Playwright on a disposable test story (deleted afterward, real stories untouched), across both the original lucide-react pass and the later emoji reversion: the row renders exactly 3 `.action-item`s with captions "Description"/"Gear"/"Map", the Map button is disabled/enabled correctly at each stage, and clicking the Description icon still opens its modal correctly throughout. Boxes below are for you to confirm yourself.
- [ ] Description and Weapons & Gear render as small square icon buttons in a row, not text-label buttons
- [ ] Description's icon is a scroll/text icon; Weapons & Gear's is a briefcase
- [ ] Each button has a small caption centered beneath it: "Description" and "Gear" (not "Weapons & Gear")
- [ ] Clicking either button still opens the same modal as before, titled "Description" / "Weapons & Gear" respectively, with all prior behavior (save/cancel/persistence/500-char limit) intact
- [ ] The icons visibly respond to hover/theme like text would (they use `currentColor`, not a fixed color)
