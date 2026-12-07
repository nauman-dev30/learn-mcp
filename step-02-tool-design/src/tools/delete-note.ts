import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storageError, toolError } from "../errors";
import { deleteNote, noteIdSchema } from "../notes";

const inputSchema = z.object({ id: noteIdSchema });

const outputSchema = z.object({
  id: z.string().describe("The ID of the note that was deleted."),
  deleted: z.literal(true).describe("Always true: the note no longer exists."),
});

export function register(server: McpServer): void {
  server.registerTool(
    "delete_note",
    {
      title: "Delete a note",
      description:
        "Permanently delete one note by its ID. It cannot be undone. Use it only when the user asks to delete or remove a note; if you don't have the ID, call list_notes first.",
      inputSchema,
      outputSchema,
      // Destructive, so hosts ask the user before running it. Idempotent:
      // deleting the same note again changes nothing more.
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      let deleted: boolean;
      try {
        deleted = await deleteNote(id);
      } catch (err) {
        return storageError("delete_note", err, "Deleting is safe to repeat, so try delete_note again in a moment.");
      }
      if (!deleted) {
        return toolError(
          `No note has the ID ${id}, so nothing was deleted. It may already be gone, or the ID may be mistyped. Call list_notes to check.`,
        );
      }
      return {
        content: [{ type: "text", text: `Deleted note ${id}.` }],
        structuredContent: { id, deleted: true as const },
      };
    },
  );
}
