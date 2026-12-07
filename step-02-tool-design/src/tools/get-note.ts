import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storageError, toolError } from "../errors";
import { getNote, noteIdSchema, noteSchema, type Note } from "../notes";

const inputSchema = z.object({ id: noteIdSchema });

export function register(server: McpServer): void {
  server.registerTool(
    "get_note",
    {
      title: "Get a note",
      description:
        "Read one note in full (title, body and creation date) by its ID. Use it when the user wants the contents of a specific note. If you don't have the ID, call list_notes first.",
      inputSchema,
      outputSchema: noteSchema,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      let note: Note | null;
      try {
        note = await getNote(id);
      } catch (err) {
        return storageError("get_note", err, "Reading is safe to repeat, so try get_note again in a moment.");
      }
      if (!note) {
        return toolError(`No note has the ID ${id}. It may have been deleted, or the ID may be mistyped. Call list_notes to find the right ID.`);
      }
      // The text carries the body too, for clients that read only text.
      return {
        content: [{ type: "text", text: `"${note.title}" (created ${note.createdAt}):\n${note.body}` }],
        structuredContent: note,
      };
    },
  );
}
