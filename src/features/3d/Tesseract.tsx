import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion'
import { drawTesseract } from './tesseractGeometry'

/** The logo: a tesseract turning through the fourth dimension, 30 frames a second (none while hidden). */
export function Tesseract({ size = 44 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const reduce = prefersReducedMotion()
    const t0 = performance.now()
    let raf = 0
    let drawn = -1e9
    const draw = (ms: number = performance.now()) => {
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      // reduced motion: one still drawing
      if (!reduce) raf = requestAnimationFrame(draw)
      if (!reduce && (document.hidden || ms - drawn < 1000 / 30)) return
      drawn = ms
      drawTesseract(ctx, ctx.canvas.width, reduce ? 2.2 : (performance.now() - t0) / 1000)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
    }
  }, [])
  return (
    <canvas
      ref={ref}
      width={size * 2}
      height={size * 2}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Hub logo: a tesseract turning through the fourth dimension"
    />
  )
}
