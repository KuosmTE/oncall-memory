// The judge is unavailable in unit tests: handlers must fall back to token ranking, not fail.
// The call is still recorded so a test can assert *how* the judge was asked.
export let lastCall = null;

export async function chat(args) {
  lastCall = args;
  throw new Error("no LLM in tests");
}
