import * as THREE from 'three'

/** Material settings for light that adds up: it glows over whatever is behind it and never hides it. */
export const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const

/**
 * A soft round white dot, `px` pixels square, for sprites and points. The light is full at the centre, down to
 * `strength` at `shoulder` (0 = centre, 1 = edge) and gone at the edge.
 */
export function glowTexture(px: number, shoulder: number, strength: number): THREE.Texture {
  const gc = document.createElement('canvas')
  gc.width = gc.height = px
  const g = gc.getContext('2d')
  if (g) {
    const r = px / 2
    const grad = g.createRadialGradient(r, r, 0, r, r, r)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(shoulder, `rgba(255,255,255,${strength})`)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, px, px)
  }
  return new THREE.CanvasTexture(gc)
}
