/**
 * Build-time settings (Vite env, see .env). Kept out of the code so the same source builds the hub and the demo.
 */

/** The folder a new agent starts in when the server suggests none. */
export const DEFAULT_FOLDER: string = import.meta.env.VITE_DEFAULT_FOLDER ?? ''

/** Whether the demo has drivers. (In a live build the server decides, by naming them in /api/state or not.) */
export const DEMO_DRIVERS: boolean = import.meta.env.VITE_DEMO_DRIVERS === '1'
