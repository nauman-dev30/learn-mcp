import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storageError } from "../errors";
import { bodySchema, createNote, noteSchema, titleSchema, type Note } from "../notes";

const inputSchema = z.object({ title: titleSchema, body: bodySchema });

export function register(server: McpServer): void {
  server.registerTool(
    "create_note",
    {
      title: "Create a note",
      description:
        "Save a new note with a title and body, and return its new ID. Use it when the user asks to write down, save or remember something. It always makes a new note; it does not edit an existing one.",
      inputSchema,
      outputSchema: noteSchema,
      // A write, but it only adds: it never overwrites or removes a note.
      // Not idempotent: calling it twice makes two notes.
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ title, body }) => {
      let note: Note;
      try {
        note = await createNote(title, body);
      } catch (err) {
        // A failed write may still have landed, and a blind retry would then
        // make a duplicate, so the model checks first.
        return storageError(
          "create_note",
          err,
          `The note may or may not have been saved. Call list_notes and look for the title "${title}" before trying create_note again.`,
        );
      }
      return {
        content: [{ type: "text", text: `Created note "${note.title}" with ID ${note.id}.` }],
        structuredContent: note,
      };
    },
  );
}
