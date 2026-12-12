import * as THREE from 'three'
import { prefersReducedMotion } from '../../lib/motion'
import { disposeTree } from './dispose'
import {
  dustPoints,
  GALAXY,
  galaxyGroup,
  orbitAt,
  PLACE,
  satellites,
  starAt,
  type GalaxyGroup,
  type GalaxyMark,
  type Vec3,
} from './galaxyLayout'

export interface GalaxyInput {
  cards: { n: number; group: GalaxyGroup }[]
  agents: GalaxyMark[]
  drivers: GalaxyMark[]
}

/** The cards as the scene needs them (a stable input: only what changes the picture). */
export const galaxyInput = (
  cards: readonly { n: number; open: boolean; status: string; waiting: boolean }[],
  agents: GalaxyMark[],
  drivers: GalaxyMark[],
): GalaxyInput => ({ cards: cards.map((c) => ({ n: c.n, group: galaxyGroup(c) })), agents, drivers })

/** Satellite trails: this many past positions, fading out. */
const TRAIL = 28
const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const

function dotTexture(): THREE.Texture {
  const gc = document.createElement('canvas')
  gc.width = gc.height = 64
  const g = gc.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.3, 'rgba(255,255,255,0.5)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(gc)
}

/**
 * Draws the backlog galaxy into `canvas` until the returned function is called (which also gives the WebGL context
 * back at once: a page may keep only ~16). Returns null when the browser has no WebGL.
 * Every agent on a card is a small satellite in its account's colour circling that card's star with a fading trail;
 * a running driver is a slow ring of light around its card.
 */
export function startGalaxy(canvas: HTMLCanvasElement, input: GalaxyInput): (() => void) | null {
  let renderer: THREE.WebGLRenderer
  // a dim, full-window background: no antialias and one pixel per CSS pixel are invisible under the glass panels
  // and cost a quarter of the GPU time on a 4K screen
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' })
  } catch {
    return null
  }
  renderer.setPixelRatio(1)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#04060a')
  const camera = new THREE.PerspectiveCamera(45, 2, 0.1, 200)
  const dot = dotTexture()
  const galaxy = new THREE.Group()
  scene.add(galaxy)

  const points = (list: readonly Vec3[], color: string, size: number, opacity: number) => {
    const p = new Float32Array(Math.max(list.length, 1) * 3)
    list.forEach((xyz, i) => {
      p.set(xyz, i * 3)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setDrawRange(0, list.length)
    const material = new THREE.PointsMaterial({ color, size, map: dot, opacity, sizeAttenuation: true, ...additive })
    galaxy.add(new THREE.Points(g, material))
    return material
  }

  points(dustPoints(), '#123a55', 0.12, 0.7)
  const where = new Map<number, Vec3>()
  const groupMat = {} as Record<GalaxyGroup, THREE.PointsMaterial>
  for (const g of GALAXY) {
    const at = input.cards
      .filter((c) => c.group === g.key)
      .map((c) => {
        const p = starAt(c.n, g.key)
        where.set(c.n, p)
        return p
      })
    groupMat[g.key] = points(at, g.hex, PLACE[g.key][2], g.key === 'closed' ? 0.9 : 1)
  }
  const coreMat = new THREE.SpriteMaterial({ map: dot, color: '#8fd3ff', opacity: 0.55, ...additive })
  const core = new THREE.Sprite(coreMat)
  core.scale.setScalar(4.5)
  galaxy.add(core)

  const sats = satellites(input.agents, where).map((s) => {
    const c = new THREE.Color(s.hex)
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, opacity: 1, ...additive }))
    head.scale.setScalar(0.45)
    const pos = new Float32Array(TRAIL * 3)
    const col = new Float32Array(TRAIL * 3)
    for (let k = 0; k < TRAIL; k++) {
      const f = 1 - k / TRAIL
      col.set([c.r * f, c.g * f, c.b * f], k * 3)
    }
    const tg = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(pos, 3)
    tg.setAttribute('position', posAttr)
    tg.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, ...additive }))
    galaxy.add(head, trail)
    return { s, head, pos, posAttr, filled: false }
  })

  const halos = input.drivers.flatMap((d) => {
    const at = where.get(d.card)
    if (!at) return []
    const mat = new THREE.MeshBasicMaterial({ color: d.hex, opacity: 0.85, ...additive })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.018, 6, 64), mat)
    ring.position.set(...at)
    ring.rotation.x = Math.PI / 2.4
    galaxy.add(ring)
    return [{ ring, mat }]
  })

  const reduce = prefersReducedMotion()
  const t0 = performance.now()
  camera.position.set(0, 7.5, 12.5)
  camera.lookAt(0, -0.6, 0)
  let raf = 0
  let drawn = -1e9
  const frame = (ms: number = performance.now()) => {
    // reduced motion: one still frame (drawn again only on resize); else 30 frames a second while the window shows
    if (!reduce) raf = requestAnimationFrame(frame)
    if (!reduce && (document.hidden || ms - drawn < 1000 / 30)) return
    drawn = ms
    const t = reduce ? 0 : (ms - t0) / 1000
    galaxy.rotation.y = -t * 0.04
    groupMat.waiting.size = 0.6 + 0.3 * Math.abs(Math.sin(t * 2.2))
    groupMat.progress.size = 0.55 + 0.1 * Math.sin(t * 3)
    coreMat.opacity = 0.45 + 0.1 * Math.sin(t * 1.3)
    for (const sat of sats) {
      const p = orbitAt(sat.s, t)
      sat.head.position.set(...p)
      if (!sat.filled || reduce) {
        // the first frame (or a still one): the trail lies along the orbit behind it
        for (let k = 0; k < TRAIL; k++) sat.pos.set(orbitAt(sat.s, t - k * 0.035), k * 3)
        sat.filled = true
      } else {
        sat.pos.copyWithin(3, 0, (TRAIL - 1) * 3)
        sat.pos.set(p, 0)
      }
      sat.posAttr.needsUpdate = true
    }
    for (const h of halos) {
      h.ring.rotation.z = t * 0.6
      h.mat.opacity = 0.55 + 0.3 * Math.sin(t * 1.7)
    }
    renderer.render(scene, camera)
  }
  const size = () => {
    const W = window.innerWidth
    const H = window.innerHeight
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    if (reduce) frame()
  }
  window.addEventListener('resize', size)
  size()
  if (!reduce) frame()
  return () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', size)
    disposeTree(scene)
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
