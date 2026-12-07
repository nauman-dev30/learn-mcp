# Step 02 notes

Live server: https://learn-mcp-step-02.nauman-dev1.workers.dev/mcp

## Practice questions

Practice: 1 B, 2 B, 3 D, 4 B, 5 A, 6 B, 7 D, 8 A, 9 C, 10 D

Score: 7/10. Missed: 2 (right: A), 3 (right: C), 4 (right: D).

## Bad vs. good tool design (prompt 6)

The bad version lives in `src/bad-example/bad-create-note.ts`. It is not registered: `server.ts` never imports it, so the deployed server doesn't have it. The good version is `src/tools/create-note.ts`.

|             | Bad: `save`                           | Good: `create_note`                                                       |
| ----------- | ------------------------------------- | ------------------------------------------------------------------------- |
| Name        | `save`: save what?                    | `create_note`: verb plus object, matches the other note tools             |
| Description | none                                  | says what it does, when to use it, and that it never edits                |
| Input       | one optional `data` string, no limits | required `title` (1 to 100 chars) and `body` (1 to 5,000), each described |
| Output      | text `"ok"`                           | the note as `structuredContent` (with its ID), plus a short summary       |
| Annotations | none                                  | not read-only, not destructive, not idempotent                            |
| Errors      | throws `"bad input"`                  | Zod messages and an `isError` result that say what to do next             |

Why the good one gets called correctly more often:

- **The model picks tools by name and description.** With `save` and no description, the model can't tell whether the tool is right for "remember this", and it may skip the tool or pick the wrong one. `create_note` plus a "use it when..." line matches the user's words.
- **The schema is the instructions for the arguments.** A single optional `data` field leaves the model guessing the format, so the title and body come out wrong. Named, required, length-limited fields with descriptions give it one right way to call the tool.
- **The result feeds the next call.** `"ok"` gives no ID, so the model can't follow up with `get_note` or `delete_note`. Structured output gives it the ID.
- **Annotations let the client decide about confirmation.** Without them, a client must treat `save` as possibly destructive.
- **Errors it can fix.** A thrown `"bad input"` is a dead end. A message such as "Title must not be empty" lets the model correct the call and retry.

## Live server

- Deployed 2026-12-07, version `c20f1b3f-d886-46af-8c17-d9a19c8f61da`.
- Live check: `tools/list` shows the 4 notes tools with their annotations; a test note was created, listed, read and deleted through real MCP calls.

## Testing in Claude and ChatGPT

- **ChatGPT (developer mode):** picked the right tool for all 5 prompts. It ran `delete_note` without asking for confirmation, so `destructiveHint` is only a hint that the host may ignore.
- **Claude (claude.ai, connector on):** "Remember this for me: call the Lahore supplier on Friday..." went to Claude's built-in Scheduled tasks, not `create_note`, and "What have I got saved so far?" listed scheduled tasks. In a new chat, "Save a note: ..." and "List my notes." used the connector, and get, delete and the "jot down two" prompt worked (Claude saw both notes already existed and didn't add duplicates).
- Screenshots: `claude.png`, `claude-2.png`, `chatgpt.png`, `chatgpt-2.png`.

## Reflection

- What I learned: I learnt how to make better tools. I am saying better because even after following the instructions on how to make good tools, Claude still picked a wrong one, and that is not a small problem. Imagine a client works with that tool and asks it to save a note. Clients are normally not technical, so he will not know that the note has not been saved but went into Claude's scheduler instead. He can miss that note, maybe many notes, and the client will say the connector is not working.
- What was hard and how I got past it: the same problem as in 1 was a bit hard and confusing. I got past it by using the words "save a note" instead of "Remember this for me".
- What I will learn next: I will learn how to write tool descriptions with the words users actually say ("remember", "jot down") so my tools win over Claude's built-in ones, and test them with real non-technical prompts.
