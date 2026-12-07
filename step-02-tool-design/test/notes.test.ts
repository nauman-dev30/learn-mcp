import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../src/server";

// The 2026-07-28 spec has no handshake: every request carries the protocol
// version and client capabilities itself, in headers and in params._meta.
async function rpc(method: string, params: Record<string, unknown>, mcpName?: string) {
  const response = await exports.default.fetch("http://example.com/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": method,
      ...(mcpName ? { "Mcp-Name": mcpName } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  expect(response.status).toBe(200);
  return ((await response.json()) as { result: unknown }).result;
}

interface ToolResult {
  isError?: boolean;
  content: { type: string; text: string }[];
  // any: each tool returns a different shape, and tests read only the fields they check.
  structuredContent?: Record<string, any>;
}

async function callTool(name: string, args: Record<string, unknown>) {
  const result = (await rpc("tools/call", { name, arguments: args }, name)) as ToolResult;
  return { isError: result.isError ?? false, text: result.content[0]?.text ?? "", data: result.structuredContent };
}

async function create(title: string, body = "x"): Promise<string> {
  const { data } = await callTool("create_note", { title, body });
  return data?.id as string;
}

describe("statelessness", () => {
  it("builds a new McpServer on every call to the factory", () => {
    expect(createServer()).not.toBe(createServer());
  });
});

describe("notes in KV", () => {
  it("creates a note with structured content and a short text summary", async () => {
    const result = await callTool("create_note", { title: "Supplier call", body: "Ask about May prices." });
    expect(result.isError).toBe(false);
    expect(result.data).toMatchObject({ title: "Supplier call", body: "Ask about May prices." });
    expect(result.text).toBe(`Created note "Supplier call" with ID ${result.data?.id}.`);
  });

  it("reads a note back in a separate request", async () => {
    const id = await create("Supplier call", "Ask about May prices.");
    const read = await callTool("get_note", { id });
    expect(read.isError).toBe(false);
    expect(read.data).toMatchObject({ id, title: "Supplier call", body: "Ask about May prices." });
    expect(read.text).toContain("Ask about May prices.");
  });

  it("lists notes with their IDs and titles, without bodies", async () => {
    const id = await create("Restock", "Order 40 boxes.");
    const list = await callTool("list_notes", {});
    expect(list.data?.notes).toContainEqual(expect.objectContaining({ id, title: "Restock" }));
    expect(JSON.stringify(list.data)).not.toContain("Order 40 boxes.");
    expect(list.text).toContain(`Restock (${id})`);
  });

  it("pages through notes with limit and nextCursor", async () => {
    for (const n of [1, 2, 3]) await create(`Page ${n}`);
    const first = await callTool("list_notes", { limit: 2 });
    expect(first.data?.notes).toHaveLength(2);
    expect(first.data?.nextCursor).toBeTruthy();
    const second = await callTool("list_notes", { limit: 2, cursor: first.data?.nextCursor });
    const secondIds = (second.data?.notes as { id: string }[]).map((n) => n.id);
    expect(secondIds).not.toContain(first.data?.notes[0].id);
  });

  it("deletes a note, after which get_note no longer finds it", async () => {
    const id = await create("Temp");
    const deleted = await callTool("delete_note", { id });
    expect(deleted.isError).toBe(false);
    expect(deleted.data).toEqual({ id, deleted: true });
    const read = await callTool("get_note", { id });
    expect(read.isError).toBe(true);
    expect(read.text).toContain("list_notes");
  });

  it("says so when deleting a note that does not exist", async () => {
    const result = await callTool("delete_note", { id: crypto.randomUUID() });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("nothing was deleted");
  });
});

describe("tool definitions", () => {
  it("gives every tool a title, an output schema and the right annotations", async () => {
    const { tools } = (await rpc("tools/list", {})) as {
      tools: { name: string; title?: string; outputSchema?: object; annotations?: Record<string, boolean> }[];
    };
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    expect(Object.keys(byName).sort()).toEqual(["create_note", "delete_note", "get_note", "list_notes"]);
    for (const tool of tools) {
      expect(tool.title).toBeTruthy();
      expect(tool.outputSchema).toBeTruthy();
      expect(tool.annotations?.openWorldHint).toBe(false);
    }
    expect(byName.list_notes?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(byName.get_note?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(byName.create_note?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: false, idempotentHint: false });
    expect(byName.delete_note?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true, idempotentHint: true });
  });
});

describe("bad input", () => {
  // The SDK checks the Zod schema and returns our message as an isError result.
  it.each([
    ["create_note", { title: "", body: "x" }, "Title must not be empty."],
    ["create_note", { title: "x".repeat(101), body: "x" }, "at most 100 characters"],
    ["create_note", { title: "No body" }, "body is required"],
    ["get_note", { id: "not-a-uuid" }, "Call list_notes to find it."],
    ["list_notes", { limit: 51 }, "Use nextCursor to get more notes."],
    ["list_notes", { limit: 2.5 }, "whole number"],
  ])("rejects %s with %j and says how to fix it", async (name, args, hint) => {
    const result = await callTool(name, args);
    expect(result.isError).toBe(true);
    expect(result.text).toContain(hint);
  });
});

describe("not found", () => {
  it("get_note names the ID and points to list_notes", async () => {
    const id = crypto.randomUUID();
    const result = await callTool("get_note", { id });
    expect(result.isError).toBe(true);
    expect(result.text).toContain(id);
    expect(result.text).toContain("list_notes");
  });
});

describe("storage failures", () => {
  // Make KV fail the way it does in an outage, and check the tool answers
  // with a recoverable error instead of throwing. The spies are removed after
  // each test, so the other tests use the real (local) KV.
  afterEach(() => vi.restoreAllMocks());
  const outage = () => Promise.reject(new Error("KV GET failed: 503"));

  it("get_note says it is temporary and safe to retry", async () => {
    vi.spyOn(env.NOTES, "get").mockImplementation(outage);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await callTool("get_note", { id: crypto.randomUUID() });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("temporary server problem");
    expect(result.text).toContain("try get_note again");
    expect(result.text).not.toContain("503"); // details go to the logs only
    expect(log).toHaveBeenCalled();
  });

  it("create_note warns the note may exist, to avoid a duplicate", async () => {
    vi.spyOn(env.NOTES, "put").mockImplementation(outage);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await callTool("create_note", { title: "Flaky", body: "x" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain('Call list_notes and look for the title "Flaky"');
  });

  it("delete_note says it is safe to retry", async () => {
    vi.spyOn(env.NOTES, "get").mockImplementation(outage);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await callTool("delete_note", { id: crypto.randomUUID() });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("try delete_note again");
  });

  it("list_notes with a cursor suggests starting from the first page", async () => {
    vi.spyOn(env.NOTES, "list").mockImplementation(outage);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await callTool("list_notes", { cursor: "stale" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("without it to start from the first page");
  });
});
