import { McpServer } from "@modelcontextprotocol/server";
import { register as registerListNotes } from "./tools/list-notes";
import { register as registerGetNote } from "./tools/get-note";
import { register as registerCreateNote } from "./tools/create-note";
import { register as registerDeleteNote } from "./tools/delete-note";

// Called by the handler on every request, so each request gets its own
// fresh server. Nothing here may be cached at module level, and no note is
// ever kept in memory: the notes live in the NOTES KV namespace.
export function createServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-02", version: "0.1.0" });

  registerListNotes(server);
  registerGetNote(server);
  registerCreateNote(server);
  registerDeleteNote(server);

  return server;
}
