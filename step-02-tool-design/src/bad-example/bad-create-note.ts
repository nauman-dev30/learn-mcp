import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createNote } from "../notes";

// A DELIBERATELY BAD copy of create_note, kept only for the step 2 comparison
// in NOTES.md. server.ts never imports this file, so it is not part of the
// deployed server and the model never sees it. Compare it with
// src/tools/create-note.ts.

// Loose schema: one free-text field, optional, no limits, no description.
// The model has to guess that it should pack the title and body in here.
const inputSchema = z.object({ data: z.string().optional() });

export function registerBadCreateNote(server: McpServer): void {
  server.registerTool(
    // Vague name: "save" what? It could be a note, a file or a setting.
    "save",
    {
      // No title, no description, no output schema, no annotations.
      inputSchema,
    },
    async ({ data }) => {
      // Guesses the title from the first line, and throws an opaque error
      // instead of returning one the model could recover from.
      if (!data) throw new Error("bad input");
      const [first = "", ...rest] = data.split("\n");
      await createNote(first, rest.join("\n") || first);
      // Text only: no note ID, so the model can't fetch or delete it later.
      return { content: [{ type: "text", text: "ok" }] };
    },
  );
}
