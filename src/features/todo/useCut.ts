import { useLayoutEffect, useRef, useState } from 'react'

/**
 * A ref for a text whose height the CSS limits, and whether that cut any of it off. Measured, and again whenever its
 * size changes: how much fits depends on the width of the column.
 */
export function useCut<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [cut, setCut] = useState(false)
  // before the paint: a frame without Read all would make every list under it jump
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      setCut(el.scrollHeight > el.clientHeight + 1)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  return { ref, cut }
}
