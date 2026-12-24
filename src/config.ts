/**
 * Build-time settings (Vite env, see .env). Kept out of the code so the same source builds the hub and the demo.
 */

/** The folder a new agent starts in when the server suggests none. */
export const DEFAULT_FOLDER: string = import.meta.env.VITE_DEFAULT_FOLDER ?? ''
