# Tasks: Prompt Caching

## Implementation
- [x] `system` sent as a cacheable content block
- [x] Last tool in `tools` carries a cache breakpoint
- [x] Second-to-last message in the merged history carries a cache breakpoint (only when more than one turn exists)

## Verification
Confirmed directly against the real Anthropic API (no UI surface — this is a request-shape change only). First tested with a standalone script replicating the request shape, then against the actual `generateReply` function with realistic DB-row-shaped history: call 1 showed `cache_creation_input_tokens: 2528` (and already `cache_read_input_tokens: 1554` from the system-prompt/tools prefix overlapping a just-prior test run — a real demonstration of the TTL window in action); call 2 with identical history immediately after showed `cache_creation_input_tokens: 0`, `cache_read_input_tokens: 4082` — a full cache hit. Both replies were coherent, in-character, and correctly grounded in the established scene, confirming no quality impact. Single-message history (no second-to-last entry to mark) ran without error. Temp verification scripts and a temporary debug log line were removed afterward. Boxes below are for you to confirm yourself.
- [ ] First call on a fresh conversation shows `cache_creation_input_tokens > 0` in the response usage
- [ ] A second call shortly after (same conversation, within the cache TTL) shows `cache_read_input_tokens > 0`
- [ ] Reply content/quality is unaffected — a normal DM turn still produces a coherent, correct response with caching enabled
- [ ] A conversation with only one message (no second-to-last entry to cache) doesn't error
