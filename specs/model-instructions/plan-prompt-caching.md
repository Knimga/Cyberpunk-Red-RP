# Plan: Prompt Caching

## Approach
`generateReply` in `server/lib/claude.js` currently sends `system` as a plain string, `tools` as plain objects, and `messages` with plain-string `content`. Prompt caching requires the cacheable parts to be in content-block form with a `cache_control` field on the block marking the end of a cacheable prefix. Convert only what's needed into block form; everything else stays as-is.

## Changes (`server/lib/claude.js`)
- `system`: build as `[{ type: "text", text: systemText, cache_control: { type: "ephemeral" } }]` instead of a plain string.
- `tools`: after fetching from `getMcpTools()`, attach `cache_control: { type: "ephemeral" }` to the last tool in the array (each call gets a fresh array from `mcpClient.js`, so mutating it is safe — no shared-reference risk).
- `messages`: after `toAnthropicMessages(history)`, if there's more than one merged turn, convert the second-to-last entry's `content` (a string) into `[{ type: "text", text: <that string>, cache_control: { type: "ephemeral" } }]`. Everything before it is then part of the cached prefix; the newest turn and this call's reply stay uncached (they're new every time regardless).
- No change to the tool-use loop itself, `toAnthropicMessages`, or anything else — this only touches how the request to `messages.create` is assembled.

## Verification approach
Since caching is invisible in the response *content*, verify via the API response's `usage` field (`cache_creation_input_tokens` on a cache-writing call, `cache_read_input_tokens` > 0 on a subsequent call within the TTL against the same prefix) rather than anything user-facing. Confirm normal replies are unaffected in content/quality alongside this.

## Explicitly out of scope
- Extended (1-hour) cache TTL — default ephemeral (~5 min) is enough for this app's usage pattern (two players actively going back and forth), no need for the beta long-TTL option
- Caching within the MCP tool-use loop itself (lore lookups mid-turn) — not persisted across turns, nothing to gain
- Any UI/cost-visibility surface (e.g. showing token savings) — not requested

## Structure
```
server/
  lib/
    claude.js    (edited: system/tools/messages built with cache_control)
```
