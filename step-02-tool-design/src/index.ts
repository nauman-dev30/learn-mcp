import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server";

// Created once when the Worker starts. It holds only the factory and options,
// never request data: it calls createServer() for every request.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/mcp") {
      return handler(request, env, ctx);
    }
    return new Response("Not found. The MCP endpoint is /mcp.", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
