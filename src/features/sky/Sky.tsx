import { useEffect, useMemo, useRef, useState } from 'react'
import type { Backlog } from '../../api/types'
import { useApi } from '../../hooks/useApi'
import { useKey } from '../../hooks/useKey'
import { prefersReducedMotion } from '../../lib/motion'
import { drawSky, starNear } from './drawSky'
import { dayText, skyLayout, type Star } from './skyLayout'

/** The owner's sky, opened from the header clock: every finished card is a star (see skyLayout). */
export function Sky({ onClose }: { onClose: () => void }) {
  const { data } = useApi<Backlog>('/api/backlog', 0)
  const sky = useMemo(() => (data?.cards ? skyLayout(data.cards) : null), [data])
  const ref = useRef<HTMLCanvasElement>(null)
  const hoverRef = useRef<Star | null>(null)
  const [hover, setHover] = useState<{ s: Star; x: number; y: number } | null>(null)
  useKey('Escape', onClose)

  useEffect(() => {
    const cv = ref.current
    if (!cv || !sky) return
    const reduce = prefersReducedMotion()
    const t0 = performance.now()
    const replay = reduce ? 1 : 6500
    let raf = 0
    let W = 0
    let H = 0
    let R = 0
    let dpr = 1
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = cv.clientWidth
      H = cv.clientHeight
      R = Math.min(W * 0.5, H * 0.6) * 0.92
      cv.width = W * dpr
      cv.height = H * dpr
    }
    size()
    window.addEventListener('resize', size)
    const draw = (now: number) => {
      const ctx = cv.getContext('2d')
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        const ms = now - t0
        drawSky(sky, { ctx, W, H, R, t: ms / 1000, ms, replay, reduce, hover: hoverRef.current })
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    const move = (e: MouseEvent) => {
      const b = cv.getBoundingClientRect()
      const mx = e.clientX - b.left
      const my = e.clientY - b.top
      const best = starNear(sky, mx, my, W, H, R)
      hoverRef.current = best
      setHover(best ? { s: best, x: mx, y: my } : null)
    }
    cv.addEventListener('mousemove', move)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', size)
      cv.removeEventListener('mousemove', move)
    }
  }, [sky])

  const waiting = sky?.open.filter((o) => o.waiting).length ?? 0
  return (
    <div className="sky" role="dialog" aria-modal="true" aria-label="Your sky: every card you finished">
      <canvas ref={ref} className="sky-cv" />
      <div className="sky-text">
        <div className="sky-kicker">Your sky</div>
        {!sky && <div className="sky-sub">Reading the backlog…</div>}
        {sky && !sky.stars.length && (
          <>
            <div className="sky-big">0</div>
            <div className="sky-sub">Nothing finished yet. The first card you close will be your first star.</div>
          </>
        )}
        {sky && sky.stars.length > 0 && (
          <>
            <div className="sky-big">{sky.stars.length}</div>
            <div className="sky-sub">
              things you finished, {dayText(sky.first)} to {dayText(sky.last)}
            </div>
            <div className="sky-line">
              Each light is one of them. Every day you finished something is a constellation; your biggest is{' '}
              {dayText(sky.best?.d)}, with {sky.best?.n}.
            </div>
            <div className="sky-line mut">
              {sky.open.length} still wait on the rim, unlit
              {waiting ? `; the ${waiting} amber ones are waiting on you` : ''}.
            </div>
          </>
        )}
      </div>
      {hover && (
        <div
          className="sky-tip"
          style={{
            left: Math.min(hover.x + 14, window.innerWidth - 340),
            top: Math.min(hover.y + 10, window.innerHeight - 80),
          }}
        >
          <b>TASK-{hover.s.c.n}</b> {hover.s.c.title}
          <br />
          <span>finished {dayText(hover.s.c.closed ?? undefined)}</span>
        </div>
      )}
      <button type="button" className="btn ghost small sky-close" onClick={onClose}>
        Close
      </button>
    </div>
  )
}
