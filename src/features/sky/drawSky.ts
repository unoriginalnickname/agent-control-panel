import { day } from '../../lib/fmt'
import type { SkyLayout, Star } from './skyLayout'

/** How the sky is drawn this frame. */
export interface SkyFrame {
  ctx: CanvasRenderingContext2D
  /** Canvas size in CSS pixels and the sky's radius. */
  W: number
  H: number
  R: number
  /** Seconds since the sky opened. */
  t: number
  /** Milliseconds since the sky opened. */
  ms: number
  /** How long the history takes to light up (ms). */
  replay: number
  reduce: boolean
  hover: Star | null
}

/** Labels for days with at least this many cards. */
const LABEL_MIN = 15

export function drawSky(sky: SkyLayout, f: SkyFrame): void {
  const { ctx, W, H, R, t, ms, replay, reduce, hover } = f
  const X = (x: number) => W / 2 + x * R
  const Y = (y: number) => H / 2 + y * R
  const lit = Math.min(1, ms / replay) * sky.stars.length // the history lights up in order
  ctx.fillStyle = '#04060b'
  ctx.fillRect(0, 0, W, H)
  // the arm's glow
  const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R * 1.1)
  g.addColorStop(0, 'rgba(255,214,150,0.10)')
  g.addColorStop(0.35, 'rgba(143,91,255,0.06)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  for (const d of sky.days) {
    if (!d.lead || d.lead.order > lit) continue
    const r = 18 + Math.sqrt(d.n) * 7
    const rg = ctx.createRadialGradient(X(d.x), Y(d.y), 0, X(d.x), Y(d.y), r)
    rg.addColorStop(0, 'rgba(255,220,170,0.07)')
    rg.addColorStop(1, 'rgba(255,220,170,0)')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(X(d.x), Y(d.y), r, 0, 7)
    ctx.fill()
  }
  // constellations
  ctx.lineWidth = 0.6
  for (const [a, b] of sky.links) {
    if (b.order > lit) continue
    ctx.strokeStyle = hover?.day === a.day ? 'rgba(0,232,194,0.55)' : 'rgba(180,200,255,0.13)'
    ctx.beginPath()
    ctx.moveTo(X(a.x), Y(a.y))
    ctx.lineTo(X(b.x), Y(b.y))
    ctx.stroke()
  }
  // the stars: a new one flares for 0.7 s as it lights (by time, so the last ones settle too)
  for (const s of sky.stars) {
    if (s.order > lit) break
    const since = ms - (s.order / sky.stars.length) * replay
    const flare = reduce ? 0 : Math.max(0, 1 - since / 700) * 2.5
    const tw = reduce ? 1 : 0.75 + 0.25 * Math.sin(t * 1.3 + s.tw)
    const r = s.size * (1 + flare) * (hover === s ? 2.2 : 1)
    const warm = 0.5 + 0.5 * (s.day / Math.max(1, sky.days.length - 1)) // older stars cooler, newer ones warmer
    ctx.fillStyle = `rgba(255,${Math.round(250 - warm * 40)},${Math.round(255 - warm * 95)},${0.55 + 0.45 * tw})`
    ctx.beginPath()
    ctx.arc(X(s.x), Y(s.y), r, 0, 7)
    ctx.fill()
    if (s.size > 1.5 || flare > 0.2) {
      ctx.fillStyle = `rgba(255,230,190,${0.06 * tw + flare * 0.08})`
      ctx.beginPath()
      ctx.arc(X(s.x), Y(s.y), r * 2.4, 0, 7)
      ctx.fill()
    }
  }
  // the rim: what is still open; waiting on the owner glows amber
  for (const o of sky.open) {
    const tw = reduce ? 1 : 0.5 + 0.5 * Math.sin(t * (o.waiting ? 2.2 : 0.8) + o.tw)
    ctx.fillStyle = o.waiting ? `rgba(242,184,75,${0.45 + 0.5 * tw})` : `rgba(120,160,220,${0.18 + 0.15 * tw})`
    ctx.beginPath()
    ctx.arc(X(o.x), Y(o.y), o.waiting ? 2 : 1.1, 0, 7)
    ctx.fill()
  }
  // day labels for the big days, once lit; one too close to a label already drawn is left out
  ctx.font = '500 11px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  const placed: [number, number][] = []
  sky.days.forEach((d, i) => {
    if (d.n < LABEL_MIN || !d.lead || d.lead.order > lit) return
    const lx = X(d.x)
    const ly = Y(d.y) - 22 - Math.sqrt(d.n) * 2.2
    if (placed.some(([x, y]) => Math.abs(x - lx) < 110 && Math.abs(y - ly) < 16)) return
    placed.push([lx, ly])
    ctx.fillStyle = hover?.day === i ? 'rgba(0,232,194,0.95)' : 'rgba(200,210,230,0.45)'
    ctx.fillText(`${day(d.d)} · ${d.n}`, lx, ly)
  })
}

/** The star nearest to (mx, my) within 14 px, if any. */
export function starNear(sky: SkyLayout, mx: number, my: number, W: number, H: number, R: number): Star | null {
  let best: Star | null = null
  let bd = 14 * 14
  for (const s of sky.stars) {
    const dd = (W / 2 + s.x * R - mx) ** 2 + (H / 2 + s.y * R - my) ** 2
    if (dd < bd) {
      bd = dd
      best = s
    }
  }
  return best
}
