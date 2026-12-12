/** An error's message for the page (anything thrown or rejected: an Error, a string, something else). */
export const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/** An error with its stack when it has one, for a crash screen. */
export const errorDetails = (e: unknown): string => (e instanceof Error ? (e.stack ?? e.message) : String(e))
