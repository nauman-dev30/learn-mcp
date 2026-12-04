https://learn-mcp-step-01.nauman-dev1.workers.dev/mcp

# Step 01 notes

## What I built

A minimal remote MCP server on Cloudflare Workers, over Streamable HTTP at `/mcp`, with no auth yet. It has two tools:

- `greet` takes a required `name` (1 to 100 characters) and returns a friendly greeting.
- `get_time` takes an optional IANA `timezone` and returns the current time there, or in UTC.

## Choices I made

- **Stateless server.** `createMcpHandler` (from `agents/mcp/server`) is created once at module level and holds only the factory. The factory `createServer()` builds a fresh `McpServer` and registers the tools on every request, so nothing about a request stays in memory.
- **MCP SDK v2.** I used `@modelcontextprotocol/server` 2.4.0, the version `agents` 0.34.1 lists as its peer dependency, not the v1 `@modelcontextprotocol/sdk`.
- **Zod 4 schemas.** Every input and output schema is a `z.object(...)`, with tight limits. Both tools return a short text plus `structuredContent`, and are marked read-only.
- **An empty timezone means UTC.** While testing in MCP Inspector 2.13, I found it sends `timezone: ""` for an empty box, which first failed validation. Now an empty or blank timezone is treated like a missing one.
- **Recoverable errors.** A bad zone such as `Mars/Base` returns an `isError` result that names the value and suggests a valid one, instead of throwing.
- **`compatibility_date`** is set to the day I created the step in UTC (2026-12-03), with no `nodejs_compat` flag.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:8787/mcp
```

Then, in another terminal, run `npx @modelcontextprotocol/inspector`. Choose transport **Streamable HTTP**, enter the URL `http://localhost:8787/mcp`, click **Connect**, and open **Tools**.

## Test it

```bash
npm test           # 6 tests, run inside the Workers runtime
npm run typecheck  # wrangler types && tsc
```

- One test checks that `createServer()` returns a new object each time.
- One test sends 20 concurrent `greet` calls and checks that each reply has its own name.
- Four tests cover `get_time`: left out, `""` and `"   "` give UTC, and a bad zone gives `isError`.

The 20-call test alone can't catch a shared server: `greet` is so fast that each request finishes before the next one starts. So I added the direct `createServer()` check. I showed it fails when the server is shared at module level, then restored the code.

## Deploy it

```bash
npm run deploy     # Worker learn-mcp-step-01 on workers.dev
```

## Tested in Claude and ChatGPT

I connected the live `/mcp` URL as a custom connector in Claude and as a custom MCP server in ChatGPT, and the model called `greet` in both (`claude.png`, `chatgpt.png`).

## Reflection

1. What I learned: I learnt how to develop, deploy and connect simple custom MCP server in Claude and ChatGPT.
2. What was hard and how I got past it: Grasping the concept that 20 calls at the same time can still pass the test even if we use a single server, because greeting is a very fast step. So we added a new test that checks the server is new on each request instead of checking the results.
3. What I will learn next on my own: Anything that seems difficult to me in doing the next steps, I will try to learn so it becomes easy.
