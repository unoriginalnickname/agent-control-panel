import { useLayoutEffect, useRef, type RefObject } from 'react'

/** While `open`, says how tall the row's content is (again as it grows), for the list to place the rows under it. */
export function useRowHeight(
  id: string,
  open: boolean,
  onHeight: (id: string, h: number) => void,
): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!open || !el) return
    const say = () => {
      onHeight(id, el.offsetHeight)
    }
    say()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(say)
    watch.observe(el)
    return () => {
      watch.disconnect()
    }
  }, [id, open, onHeight])
  return ref
}
