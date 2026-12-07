import { env } from "cloudflare:workers";
import { z } from "zod";

// One place that knows how notes are stored in KV, so the tools never build
// keys themselves. Each note is one KV entry: key "note:<id>", value the note
// as JSON, and metadata holding the title and date so list_notes can show a
// summary without reading every note.

export const noteIdSchema = z
  .uuid({ error: "id must be a note ID (a UUID) as returned by create_note or list_notes. Call list_notes to find it." })
  .describe("The note's ID, a UUID returned by create_note or list_notes.");

export const titleSchema = z
  .string({ error: "title is required: a short text title for the note." })
  .trim()
  .min(1, "Title must not be empty.")
  .max(100, "Title must be at most 100 characters.")
  .describe('A short title for the note, for example "Call the Karachi supplier".');

export const bodySchema = z
  .string({ error: "body is required: the full text of the note." })
  .trim()
  .min(1, "Body must not be empty.")
  .max(5000, "Body must be at most 5,000 characters.")
  .describe("The full text of the note.");

// Output schemas: the shape of each tool's structuredContent. The TypeScript
// types come from the same schemas, so the code and the contract can't drift.
export const noteSummarySchema = z.object({
  id: z.string().describe("The note's ID, for get_note or delete_note."),
  title: z.string().describe("The note's title."),
  createdAt: z.string().describe("When the note was created, ISO 8601 in UTC."),
});

export const noteSchema = noteSummarySchema.extend({
  body: z.string().describe("The full text of the note."),
});

export type Note = z.infer<typeof noteSchema>;
export type NoteSummary = z.infer<typeof noteSummarySchema>;

const PREFIX = "note:";
const keyFor = (id: string) => `${PREFIX}${id}`;

export async function createNote(title: string, body: string): Promise<Note> {
  const note: Note = { id: crypto.randomUUID(), title, body, createdAt: new Date().toISOString() };
  const metadata: Omit<NoteSummary, "id"> = { title: note.title, createdAt: note.createdAt };
  await env.NOTES.put(keyFor(note.id), JSON.stringify(note), { metadata });
  return note;
}

export async function getNote(id: string): Promise<Note | null> {
  return env.NOTES.get<Note>(keyFor(id), "json");
}

// KV list is eventually consistent: a note created a moment ago in another
// location can take up to a minute to appear here. get_note by ID sees it sooner.
export async function listNotes(
  limit: number,
  cursor?: string,
): Promise<{ notes: NoteSummary[]; nextCursor?: string }> {
  const page = await env.NOTES.list<Omit<NoteSummary, "id">>({ prefix: PREFIX, limit, cursor });
  const notes = page.keys.map((key) => ({
    id: key.name.slice(PREFIX.length),
    title: key.metadata?.title ?? "(untitled)",
    createdAt: key.metadata?.createdAt ?? "",
  }));
  return page.list_complete ? { notes } : { notes, nextCursor: page.cursor };
}

// Returns false when there was no such note, so the tool can say so.
export async function deleteNote(id: string): Promise<boolean> {
  const key = keyFor(id);
  if ((await env.NOTES.get(key)) === null) return false;
  await env.NOTES.delete(key);
  return true;
}
