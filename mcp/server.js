import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { z } from "zod";

const LORE_DIR = fileURLToPath(new URL("./lore", import.meta.url));

export function createLoreMcpServer() {
  const server = new McpServer({ name: "cyberpunk-red-lore", version: "1.0.0" });

  server.registerTool(
    "list_lore_files",
    {
      description: "List the available Cyberpunk Red lore/rules topic files.",
    },
    async () => {
      const files = readdirSync(LORE_DIR).filter((f) => f.endsWith(".txt"));
      return { content: [{ type: "text", text: JSON.stringify(files) }] };
    },
  );

  server.registerTool(
    "read_lore_file",
    {
      description: "Read the full contents of one lore/rules topic file by name.",
      inputSchema: {
        filename: z.string().describe('Filename from list_lore_files, e.g. "world.txt"'),
      },
    },
    async ({ filename }) => {
      // `filename` is ultimately model-generated input, not a hardcoded
      // value — resolve it defensively so it can't escape mcp/lore/.
      const safeName = path.basename(filename);
      const filePath = path.join(LORE_DIR, safeName);
      if (!filePath.startsWith(LORE_DIR) || !safeName.endsWith(".txt")) {
        return { content: [{ type: "text", text: "Invalid filename" }], isError: true };
      }
      try {
        const text = readFileSync(filePath, "utf-8");
        return { content: [{ type: "text", text }] };
      } catch {
        return { content: [{ type: "text", text: `File not found: ${safeName}` }], isError: true };
      }
    },
  );

  return server;
}
