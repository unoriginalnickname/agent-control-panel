import { useNow } from '../hooks/useNow'

/**
 * The header clock. It alone ticks every second: the page itself re-renders every 30 s (every time it shows is to the
 * minute), so the 3D, the plug-in links and the Start sheet are not redone 60 times a minute.
 */
export function Clock({ onClick }: { onClick: () => void }) {
  const now = useNow(1000)
  const time = new Date(now).toTimeString().slice(0, 8)
  return (
    <button type="button" className="clock mono" title="Your sky" aria-label="Open your sky" onClick={onClick}>
      {time.slice(0, 5)}
      <span className="clock-seconds">{time.slice(5)}</span>
    </button>
  )
}
