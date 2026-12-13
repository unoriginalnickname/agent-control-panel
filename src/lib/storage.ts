/** For `storage.getJson`: a stored list of ids or keys. */
export const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

/**
 * localStorage that never throws: in a private window or with storage blocked, a value is just not kept.
 */
export const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value)
    } catch {
      // not kept
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key)
    } catch {
      // not kept
    }
  },
  /** A JSON value, or `fallback` when missing, unreadable or not what `valid` accepts. */
  getJson<T>(key: string, fallback: T, valid: (v: unknown) => v is T): T {
    try {
      const v: unknown = JSON.parse(this.get(key) ?? 'null')
      return valid(v) ? v : fallback
    } catch {
      return fallback
    }
  },
}
