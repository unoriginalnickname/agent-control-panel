import { useCallback, useState } from 'react'
import { storage } from '../lib/storage'

/** A yes/no the page keeps across reloads (a folded panel): stored as '1', or removed when false. */
export function useStoredFlag(key: string): [boolean, () => void] {
  const [on, setOn] = useState(() => Boolean(storage.get(key)))
  const toggle = useCallback(() => {
    const next = !on
    setOn(next)
    if (next) storage.set(key, '1')
    else storage.remove(key)
  }, [key, on])
  return [on, toggle]
}
