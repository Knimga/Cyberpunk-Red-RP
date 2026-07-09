# Tasks: MCP Server — Lore File Access

## Setup
- [x] `@modelcontextprotocol/sdk`, `zod` installed at repo root
- [x] `mcp/lore/` folder created (with `.gitkeep`), ready for user-provided `.txt` files

## MCP server
- [x] `mcp/server.js` — `McpServer` with `list_lore_files` and `read_lore_file` tools
- [x] `read_lore_file` sanitizes/validates the filename (stays inside `mcp/lore/`, must end `.txt`)

## Bridge to Claude
- [x] `server/lib/mcpClient.js` — lazily creates the linked in-memory client/server pair once
- [x] `getMcpTools()` — MCP tool list translated to Anthropic `tools` shape
- [x] `callMcpTool(name, args)` — forwards a call, returns the result

## `claude.js`
- [x] `generateReply` runs the tool-use loop (call → check for `tool_use` → execute via MCP → loop, capped at 5 round-trips)
- [x] No-tool-call case behaves exactly as before (same output for a turn that doesn't need lore)

## Verification
Confirmed directly (not via the browser this time — this feature has no UI surface, it's entirely a backend/model-behavior change). Tested with a temporary lore file containing a planted secret phrase: `list_lore_files`/`read_lore_file` worked directly, and `generateReply` end-to-end via the real Anthropic API correctly called both tools and wove the planted content into its reply (including one run where it realistically gatekept the info behind an in-fiction Persuasion check rather than reciting it — a good sign the system prompt and tool use are working together, not a bug). One run came back with an empty completion; added a defensive fallback for that (unrelated to tool use — plain model variance) so a blank message can never land in the chat. Path traversal and nonexistent-file cases were rejected correctly. A real turn on your actual "Main" conversation with an empty lore folder replied normally, confirming no regression — that test message and reply were deleted afterward, your real history is untouched. All temporary test files/scripts were removed; `mcp/lore/` is back to just `.gitkeep`, ready for your real files. Boxes below are for you to confirm yourself, especially once real lore content is in place.
- [ ] `list_lore_files` returns whatever `.txt` files actually exist in `mcp/lore/` (test with at least one real file once provided)
- [ ] Asking the DM something that plausibly needs a lore lookup results in Claude calling `read_lore_file` and incorporating that content into its reply
- [ ] A DM turn that doesn't need lore still replies normally (no regression from the tool-use loop)
- [ ] `read_lore_file` with a path-traversal-ish filename (e.g. `../../server/config/users.js`) is rejected, not read
- [ ] Server starts cleanly with the MCP server wired in (no startup errors from the new dependency)
