import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createServer } from "../src/server";

// The 2026-07-28 spec has no handshake: every request carries the protocol
// version and client capabilities itself, in headers and in params._meta.
async function callTool(name: string, args: Record<string, unknown>, id: number) {
  const response = await exports.default.fetch("http://example.com/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name,
        arguments: args,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  expect(response.status).toBe(200);
  const body = (await response.json()) as {
    id: number;
    result: {
      isError?: boolean;
      content: { type: string; text: string }[];
      structuredContent?: Record<string, string>;
    };
  };
  return body;
}

describe("statelessness", () => {
  // The direct check: a shared, module-level server fails this at once.
  it("builds a new McpServer on every call to the factory", () => {
    const first = createServer();
    const second = createServer();
    expect(second).not.toBe(first);
  });

  it("answers 20 concurrent greet calls, each with its own name", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `Person ${i + 1}`);

    // Fire all 20 at once. On its own this can't catch a shared server:
    // greet is instant, so each request finishes before the next one starts
    // and they never really overlap. The direct check above covers that.
    const bodies = await Promise.all(names.map((name, i) => callTool("greet", { name }, i + 1)));

    bodies.forEach((body, i) => {
      expect(body.id).toBe(i + 1);
      expect(body.result.structuredContent?.greeting).toBe(
        `Hello, ${names[i]}! Welcome to Stockroom.`,
      );
    });
  });
});

describe("get_time", () => {
  it.each([{}, { timezone: "" }, { timezone: "   " }])("uses UTC for %j", async (args) => {
    const body = await callTool("get_time", args, 1);
    expect(body.result.isError).toBeFalsy();
    expect(body.result.structuredContent?.timezone).toBe("UTC");
  });

  it("returns a recoverable error that names a bad zone", async () => {
    const body = await callTool("get_time", { timezone: "Mars/Base" }, 1);
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0]?.text).toContain('"Mars/Base"');
  });
});
