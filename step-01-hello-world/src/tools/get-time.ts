import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const inputSchema = z.object({
  timezone: z
    .string()
    .trim()
    // No min(1): some clients (the MCP Inspector) send "" for an empty box,
    // and the handler treats "" like a missing value, meaning UTC.
    .max(64)
    .optional()
    .describe(
      'IANA time zone name, for example "Asia/Karachi" or "America/New_York". Leave it out or empty for UTC.',
    ),
});

const outputSchema = z.object({
  timezone: z.string().describe("The IANA time zone used."),
  iso: z.string().describe("The current instant in ISO 8601, in UTC."),
  local: z
    .string()
    .describe("The current date and time in that time zone, human-readable."),
});

export function register(server: McpServer): void {
  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        "Return the current date and time in a given IANA time zone, or in UTC if none is given. Use it when the user asks what time or date it is somewhere.",
      inputSchema,
      outputSchema,
      // Read-only, but the answer changes every call, so it is not idempotent.
      annotations: {
        readOnlyHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ timezone }) => {
      // After trim, "" and "   " are both "", so || falls back to UTC.
      const tz = timezone || "UTC";
      let local: string;
      try {
        // Intl throws a RangeError for a name that is not a valid IANA zone.
        local = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          dateStyle: "full",
          timeStyle: "long",
        }).format(new Date());
      } catch {
        // A recoverable error the model can read and fix, not an opaque throw.
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `"${tz}" is not a valid IANA time zone. Use a name like "Asia/Karachi" or "Europe/London", or leave timezone out for UTC.`,
            },
          ],
        };
      }
      const result = { timezone: tz, iso: new Date().toISOString(), local };
      return {
        content: [{ type: "text", text: `It is ${local} (${tz}).` }],
        structuredContent: result,
      };
    },
  );
}
