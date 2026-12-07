import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storageError } from "../errors";
import { listNotes, noteSummarySchema } from "../notes";

const inputSchema = z.object({
  limit: z
    .number({ error: "limit must be a whole number from 1 to 50." })
    .int("limit must be a whole number from 1 to 50.")
    .min(1, "limit must be at least 1.")
    .max(50, "limit can be at most 50. Use nextCursor to get more notes.")
    .default(20)
    .describe("How many notes to return, 1 to 50. Defaults to 20."),
  cursor: z
    .string()
    .max(1024, "That cursor is too long. Pass nextCursor exactly as list_notes returned it.")
    .optional()
    .describe("The nextCursor from a previous list_notes call, to get the next page."),
});

const outputSchema = z.object({
  notes: z.array(noteSummarySchema).describe("This page of notes, without their bodies."),
  nextCursor: z
    .string()
    .optional()
    .describe("Present when more notes exist: pass it as cursor to get the next page."),
});

export function register(server: McpServer): void {
  server.registerTool(
    "list_notes",
    {
      title: "List notes",
      description:
        "List the saved notes, returning each note's ID, title and creation date (not the body). Use it to see what notes exist or to find a note's ID. To read one note in full, use get_note.",
      inputSchema,
      outputSchema,
      // Only reads KV, so a host may run it without asking. Same input, same
      // answer (until a note changes), and it touches nothing outside this server.
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ limit, cursor }) => {
      let page: Awaited<ReturnType<typeof listNotes>>;
      try {
        page = await listNotes(limit, cursor);
      } catch (err) {
        // KV also rejects a cursor it doesn't recognise, so offer a fresh start.
        const nextStep = cursor
          ? "If you passed a cursor, call list_notes again without it to start from the first page; otherwise try again in a moment."
          : "Try again in a moment.";
        return storageError("list_notes", err, nextStep);
      }
      const lines = page.notes.map((n) => `- ${n.title} (${n.id})`);
      const more = page.nextCursor ? "\nMore notes exist: pass nextCursor to see them." : "";
      const text =
        page.notes.length === 0 ? "There are no notes yet." : `${page.notes.length} note(s):\n${lines.join("\n")}${more}`;
      return { content: [{ type: "text", text }], structuredContent: page };
    },
  );
}
