# Spec: "Mark Ready" / Party Ready Status (visual placeholder)

## Status
Superseded — the real feature is now built. See [ready-for-dm.md](../chat/ready-for-dm.md). This doc is kept as a historical record of the placeholder phase (the CSS classes it introduced are still exactly what the real feature uses — see that spec's Decisions).

## Summary
Two new, purely visual elements from the restyle mockup, illustrating where a future "ready for DM" feature could live: a "Mark Ready" toggle button next to "Ask the DM," and a ready-status dot + label on the other player's row in the Party panel. Neither did anything at first — no state, no backend, no click handler wired to real behavior, mirroring how the Map button was added earlier. That's no longer true: [ready-for-dm.md](../chat/ready-for-dm.md) wires both up to a real per-conversation ready toggle.

## Requirements
- [x] A "Mark Ready" button appears next to "Ask the DM," styled per the handoff's neon-cyan "ready" treatment, in its inactive/idle visual state
- [x] The other player's row in the Party panel gains a third line: a small dot + label showing an idle "not ready" state
- [x] Neither element is wired to any click handler, state, prop, API call, or persisted data — both are static, inert markup
- [x] The CSS for the *active* ("ready") visual state (glowing dot, bold cyan pill label) is written and available, even though nothing in the app currently triggers it

## Decisions
- **Both default to the idle/inactive look, not the mockup screenshot's "active" look.** The mockup's own screenshot shows the Party status in its *active* "Ready for DM" state, since that's what best demonstrates the neon glow treatment for handoff purposes. Showing that in the real app right now — with no actual readiness being tracked — would assert something false to a real player. Both elements render their idle state instead: "Mark Ready" (unfilled button, gray dot) and "Still writing…" (gray dot, plain text) for the partner line — exactly the mockup's own `false`-state styling, just used as the only state instead of the default one.
- **`disabled` on the button, no interaction anywhere.** Same treatment as the Map button ([character-map.md](../right-panel/character-map.md)) — a plain disabled button, not a functioning toggle with nowhere real to send its state.
- **New layout note (the one exception to "styling only" in [visual-restyle.md](visual-restyle.md))**: "Ask the DM" and "Mark Ready" are wrapped in one new flex row (`.dm-actions-row`, `justify-content: space-between`) so the new button can sit "near Ask the DM" per the handoff. This is new markup for a genuinely new element, not a layout change to anything that already existed — "Ask the DM" itself isn't resized, moved within the page, or restructured relative to the message form above it.
- **Party status line placement**: a third line inside the existing `.party-member-info` column, beneath level/role — additive to that element's existing two-line structure, not a restructuring of it.
- **Reused, not duplicated, CSS**: the dot/label/glow treatment is written once (`.ready-dot`/`.ready-label`, with `.active` modifier classes for the future real state) and used by both the button and the Party row, sized per the handoff's own spec (8px dot on the button, matching the mockup's `readyDotStyle`; 7px on the Party row, matching the mockup's `partnerDotStyle` and the README's documented "small (7px) circular indicator" token).
- **No spec update needed for `party-panel.md`**: that spec still accurately describes Party's real, functional content (name/level/role/Wound State); this placeholder line is intentionally excluded from there since it isn't part of that shipped feature — same reasoning `character-map.md` used to stay separate from `character-description.md`.

## Open Questions
Whether/when the real "ready for DM" feature gets built — not scoped here, per the handoff's own explicit note that this is out of scope.
