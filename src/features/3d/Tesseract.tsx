import { useEffect, useRef } from 'react'
import { drawTesseract } from './tesseractGeometry'

/** The logo uses the same fixed projection at every size and motion preference. */
export function Tesseract({ size = 44 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) drawTesseract(ctx, ctx.canvas.width, 2.2)
  }, [size])
  return (
    <canvas
      ref={ref}
      width={size * 2}
      height={size * 2}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Logo: a tesseract"
    />
  )
}
