# Step 00: Readiness check, my results

## Tool versions (checked 2026-11-27, Windows 11)

| Tool                      | Version          |
| ------------------------- | ---------------- |
| Node.js                   | v24.13.1         |
| npm                       | 11.21.2          |
| git                       | 2.53.0.windows.1 |
| Wrangler (`npx wrangler`) | 4.168.0          |

## The seven checks

| Check                   | Passed?                                                                                                                    | What I read                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1. Git and GitHub       | Pending: commit, tag `step-00-done` and push this file myself                                                              |                                               |
| 2. The terminal         | Yes. A variable set with `$env:` lives only in that PowerShell process, so a new window doesn't have it                    |                                               |
| 3. Reading TypeScript   | Yes, all three answers right                                                                                               |                                               |
| 4. HTTP, JSON and APIs  | Yes: 200, `application/json`, `main`, 404 for a missing repo; a Bearer header carries the token that proves who is calling |                                               |
| 5. SQL basics           | Yes (keys right; result `Karachi Foods \| 500`, with WHERE removing Lahore Traders' only order)                            | To revise: 19.3 Block 3, `GROUP BY` and `SUM` |
| 6. Keeping secrets safe | Yes: `.dev.vars` locally, `wrangler secret put` in production, `.gitignore` keeps it out, rotate a leaked key first        |                                               |
| 7. Working with Claude  | Yes. Plan shown before acting; I approved commands myself in manual mode; /build-mcp-server answered "remote MCP server over Streamable HTTP" without editing files; your answer on permissions, folders and accounts matched /permissions (workspace is only learn-mcp; deny rules for git commit and git push added in .claude/settings.local.json, kept out of git) | An instruction is not a permission, so commit and push are now blocked by deny rules, not only by a prompt |
