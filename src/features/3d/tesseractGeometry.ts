/**
 * A tesseract (a 4D cube) for the logo. Its 16 corners turn in the XW and ZW planes (through the fourth dimension),
 * are projected 4D -> 3D (perspective along w), turned in 3D, then projected 3D -> 2D.
 */

export type Vec4 = readonly [number, number, number, number]

/** The 16 corners: every sign combination of (±1, ±1, ±1, ±1). */
export const CORNERS: readonly Vec4[] = Array.from({ length: 16 }, (_, i) => [
  i & 1 ? 1 : -1,
  i & 2 ? 1 : -1,
  i & 4 ? 1 : -1,
  i & 8 ? 1 : -1,
])

/** The 32 edges: corners that differ in exactly one coordinate. */
export const EDGES: readonly (readonly [number, number])[] = CORNERS.flatMap((_, i) =>
  [0, 1, 2, 3].map((b) => [i, i ^ (1 << b)] as const).filter(([a, j]) => a < j),
)

export interface Projected {
  x: number
  y: number
  /** How near the corner is in w (-1.5..1.5 roughly): near ones are drawn brighter. */
  w: number
}

/** Every corner's place on a canvas of size S at time t (s). */
export function project(t: number, S: number): Projected[] {
  const a = t * 0.7
  const b = t * 0.45
  const c = t * 0.3
  return CORNERS.map(([x, y, z, w]) => {
    const x1 = x * Math.cos(a) - w * Math.sin(a)
    const w1 = x * Math.sin(a) + w * Math.cos(a)
    const z1 = z * Math.cos(b) - w1 * Math.sin(b)
    const w2 = z * Math.sin(b) + w1 * Math.cos(b)
    const k = 1 / (2.6 - w2)
    const X = x1 * k
    const Y = y * k
    const Z = z1 * k
    const X2 = X * Math.cos(c) + Z * Math.sin(c)
    const Z2 = -X * Math.sin(c) + Z * Math.cos(c)
    const Y2 = Y * Math.cos(0.5) - Z2 * Math.sin(0.5)
    const Z3 = Y * Math.sin(0.5) + Z2 * Math.cos(0.5)
    const q = 1 / (3 - Z3)
    return { x: S / 2 + X2 * q * S * 1.15, y: S / 2 + Y2 * q * S * 1.15, w: w2 }
  })
}

/** Near in w = 1, far = 0. */
export const nearness = (w: number): number => (w + 1.5) / 3

/** Draws the tesseract at time t: edges near in w bright cyan, far ones dim green, so the inner cube reads as far. */
export function drawTesseract(ctx: CanvasRenderingContext2D, S: number, t: number): void {
  const P = project(t, S)
  ctx.clearRect(0, 0, S, S)
  ctx.lineCap = 'round'
  for (const [i, j] of EDGES) {
    const p = P[i]
    const q = P[j]
    if (!p || !q) continue
    const f = nearness((p.w + q.w) / 2)
    ctx.strokeStyle = `rgba(${Math.round(110 - 18 * f)},${Math.round(220 - 20 * f)},${Math.round(150 + 105 * f)},${(0.35 + 0.6 * f).toFixed(2)})`
    ctx.lineWidth = 1.5 + 2 * f
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(q.x, q.y)
    ctx.stroke()
  }
  for (const p of P) {
    const f = nearness(p.w)
    ctx.fillStyle = `rgba(232,248,255,${(0.4 + 0.6 * f).toFixed(2)})`
    ctx.beginPath()
    ctx.arc(p.x, p.y, 1.5 + 2 * f, 0, Math.PI * 2)
    ctx.fill()
  }
}
