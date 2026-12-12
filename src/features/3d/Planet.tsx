import { useEffect, useRef } from 'react'
import { attachPlanet, type PlanetLook } from './planetsLoader'

export interface PlanetProps {
  /** The account's planet id (see setPlanets); none = an empty dashed circle. */
  id: string | null | undefined
  size?: number
  look?: PlanetLook
  /** The coloured glow ring around it. */
  ring?: boolean
  hex?: string | undefined
  label?: string | undefined
}

/** One account planet, drawn by the shared renderer in planets.ts. */
export function Planet({ id, size = 26, look = 'icon', ring = true, hex, label }: PlanetProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv || !id) return
    return attachPlanet(cv, id, look)
  }, [id, look])
  if (!id) return <span className="noacc" style={{ width: size, height: size }} aria-label="no account" />
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  return (
    <canvas
      ref={ref}
      className={ring ? 'pl ring' : 'pl'}
      width={Math.round(size * dpr)}
      height={Math.round(size * dpr)}
      style={{ width: size, height: size, '--glow': hex }}
      role="img"
      aria-label={label || id}
    />
  )
}
