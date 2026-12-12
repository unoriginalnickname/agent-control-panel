import { useEffect, useRef } from 'react'

/**
 * A ref for a dialog: it takes the focus when it opens, and gives it back to what had it when it closes (if that is
 * still in the page).
 */
export function useRestoreFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const back = document.activeElement
    ref.current?.focus()
    return () => {
      if (back instanceof HTMLElement && document.contains(back)) back.focus()
    }
  }, [])
  return ref
}
