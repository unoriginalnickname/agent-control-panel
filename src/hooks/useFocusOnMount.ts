import { useEffect, useRef } from 'react'

/** A ref whose element takes the focus when it first shows (a box or dialog the owner just opened). */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return ref
}
