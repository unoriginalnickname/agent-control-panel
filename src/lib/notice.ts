/** A short message after an action (a start, a log-in), shown as a toast on the Agents tab. */
export interface Notice {
  text: string
  error?: boolean
  /** The terminal tab it is about, if any. */
  tab?: string | boolean
}
