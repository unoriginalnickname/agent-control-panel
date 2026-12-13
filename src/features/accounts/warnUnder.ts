import { storage } from '../../lib/storage'

/** The user's setting: under this many percent left, usage is shown in the warning colour. */
export const DEFAULT_WARN_UNDER = 20
const KEY = 'hub-warn-under'

/** A whole percent from 0 (never warn) to 100 as typed, or null for anything else. */
export function parseWarnUnder(text: string): number | null {
  if (!/^\d{1,3}$/.test(text)) return null
  const n = Number(text)
  return n <= 100 ? n : null
}

export const savedWarnUnder = (): number => parseWarnUnder(storage.get(KEY) ?? '') ?? DEFAULT_WARN_UNDER

export function saveWarnUnder(percent: number): void {
  storage.set(KEY, String(percent))
}
