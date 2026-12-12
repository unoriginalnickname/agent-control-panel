import { useCallback, useState } from 'react'
import { storage } from '../lib/storage'

/** A yes/no the page keeps across reloads (a folded panel): stored as '1', or removed when false. */
export function useStoredFlag(key: string): [boolean, () => void] {
  const [on, setOn] = useState(() => Boolean(storage.get(key)))
  // From the current value, not the rendered one: two toggles before a render must both count. Storing `next`
  // is idempotent, so the updater may run twice (Strict Mode).
  const toggle = useCallback(() => {
    setOn((was) => {
      const next = !was
      if (next) storage.set(key, '1')
      else storage.remove(key)
      return next
    })
  }, [key])
  return [on, toggle]
}
