// Errors a tool returns as a normal result with isError: true, instead of
// throwing. The model reads the text, so each message says what went wrong
// and what to do next.

export function toolError(text: string) {
  return { isError: true as const, content: [{ type: "text" as const, text }] };
}

// For when KV itself fails (an outage, a timeout, a cursor KV refuses). The
// details go to the Worker's logs, not to the model: they help us, not it.
export function storageError(tool: string, err: unknown, nextStep: string) {
  console.error(JSON.stringify({ tool, error: err instanceof Error ? err.message : String(err) }));
  return toolError(`Note storage could not be reached just now. This is a temporary server problem, not a problem with your input. ${nextStep}`);
}
