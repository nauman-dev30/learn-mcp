import { McpServer } from "@modelcontextprotocol/server";
import { register as registerGreet } from "./tools/greet";
import { register as registerGetTime } from "./tools/get-time";

// Called by the handler on every request, so each request gets its own
// fresh server. Nothing here may be cached at module level.
export function createServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "0.1.0" });

  registerGreet(server);
  registerGetTime(server);

  return server;
}
