# Plan: MCP Server — Lore File Access

## Approach
Build a real MCP server with the official SDK, linked to the backend via an in-memory transport (no subprocess, no network hop). `server/lib/claude.js` becomes an MCP *client*: before each DM turn it fetches the MCP server's tool list, hands the tool schemas to the Anthropic API alongside the usual system prompt and history, and if Claude calls a tool, forwards that call to the MCP server and loops back with the result until Claude produces a final text reply. This is the standard "agentic tool use" loop, just with the tool provider being an actual MCP server instead of hand-rolled functions.

## Lore folder
```
mcp/
  lore/
    *.txt          — user-provided, not built by this feature
  server.js         — the MCP server: tools over mcp/lore/
```
This matches the top-level layout already planned in [structure.md](../../steering/structure.md). The folder is created empty (aside from a `.gitkeep` so it survives being committed) — content is supplied separately, not invented for this pass.

## MCP server (`mcp/server.js`)
Built with `@modelcontextprotocol/sdk`'s `McpServer`. Two tools:
- `list_lore_files` — no input, returns the `.txt` filenames present in `mcp/lore/`.
- `read_lore_file(filename)` — returns one file's full contents. Filename is resolved with `path.basename` and checked to stay inside `mcp/lore/` before reading — defensive, since the filename comes from a tool call whose argument is ultimately model-generated input, not a hardcoded value.

No search tool, no chunking — matches the spec's MVP-scope decision.

## Bridging to Claude (`server/lib/mcpClient.js`, new)
- Creates the MCP server + an `InMemoryTransport.createLinkedPair()`, connects a `Client` to one end and the server to the other, once (module-level singleton, lazily initialized on first use — no repeated setup cost per request).
- `getMcpTools()` — returns the MCP tool list translated into Anthropic's `tools` shape (`{ name, description, input_schema }` — MCP's `inputSchema` is already plain JSON Schema, so this is a direct field rename, not a real transformation).
- `callMcpTool(name, args)` — forwards a call to the MCP server, returns its result.

## `claude.js` changes
- `generateReply` now runs a loop instead of a single API call:
  1. Call `messages.create` with `tools: await getMcpTools()` added alongside the existing `system`/`messages`.
  2. If the response contains no `tool_use` blocks, return its text as before — this is the common case for turns that don't need lore lookups, and behaves identically to today.
  3. If it does, append the assistant's tool-use response to the running message list, call `callMcpTool` for each requested tool (in parallel if there's more than one), append the results as a `tool_result` user turn, and loop back to step 1.
  4. Capped at 5 round-trips as a defensive guard against a runaway tool-call loop — returns a short in-character fallback line if somehow still not done ("The DM got lost in their notes...").
- Everything else about `generateReply` (system prompt, player roster, username-prefixing, message-merging for the Anthropic alternation requirement) is unchanged.

## Explicitly out of scope for this pass
- A search/full-text tool across lore files
- Chunking or indexing large files
- Any lore *content* — the user is supplying `.txt` files separately
- Exposing the MCP server to anything outside this backend process (no stdio subprocess, no HTTP endpoint, no remote MCP connector)

## Structure
```
mcp/
  lore/
    .gitkeep
  server.js
server/
  lib/
    mcpClient.js       (new)
    claude.js           (edited: tool-use loop)
```

## Dependencies
- `@modelcontextprotocol/sdk`, `zod` — installed at the repo root, since `mcp/server.js` and `server/lib/mcpClient.js` are in different top-level folders and both need to resolve them; a root-level install satisfies both via Node's normal upward `node_modules` resolution instead of installing the same packages twice.
