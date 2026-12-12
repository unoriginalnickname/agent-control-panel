import { useMemo } from 'react'

/**
 * The same object for as long as its JSON stays the same, and that JSON: an effect that depends on the object runs
 * only when the content changes, not on every render that builds an equal copy.
 */
export function useStableJson<T>(value: T): [T, string] {
  const json = JSON.stringify(value)
  const stable = useMemo(() => JSON.parse(json) as T, [json])
  return [stable, json]
}
