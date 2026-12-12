import { useEffect, useRef } from 'react'

/**
 * Keeps the header's height in the CSS variable --head, so the pinned terminal fits between it and the bottom of the
 * window (the header wraps when the window is narrow).
 */
export function useHeadHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => {
      document.documentElement.style.setProperty('--head', `${el.offsetHeight}px`)
    }
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  return ref
}
