/**
 * Account planets: each account is a small reactor in its own colour. Size and the two rings are its usage (inner
 * ring 5 h, outer ring week); the status stays a word beside it.
 * ONE shared WebGL renderer paints every planet into plain 2D canvases: a page may keep only ~16 live WebGL contexts,
 * and the page shows a planet per account, per agent row and per dropdown.
 *   setPlanets([{ id, hex, five, week, next }])   the accounts to draw (rebuilds only what changed)
 *   attachPlanet(canvas, id, look)                draws one planet into a canvas until detached (Planet.tsx)
 *   planetPicture(id)                             a still PNG of one, for plug-in pages in frames
 *   subscribePlanets / planetsVersion             for useSyncExternalStore: the planets were (re)built
 */
import * as THREE from 'three'
import { prefersReducedMotion } from '../../lib/motion'
import { traceEvent, traceProbe } from '../trace/trace'
import { disposeTree } from './dispose'

export interface PlanetSpec {
  id: string
  hex: string
  /** Percent left of the 5-hour and the week window (null = unknown). */
  five: number | null
  week: number | null
  /** The recommended account: its sparks turn faster and its stage has a beam. */
  next: boolean
}

/** 'icon': the reactor alone, close up; 'stage': floor, stars, the beam and a slow camera. */
export type PlanetLook = 'icon' | 'stage'

interface World {
  sig: string
  scene: THREE.Scene
  tick: (t: number, dt: number) => void
  render: (look: PlanetLook, t: number) => void
}

interface View {
  cv: HTMLCanvasElement
  id: string
  look: PlanetLook
}

/** Size of the shared renderer's square (px). */
const SRC = 320
/** Icons of 22-96 px look the same at 30 frames a second as at 144, for a fifth of the cost. */
const FRAME_MS = 1000 / 30
/** An icon crops the stage's edge a little. */
const ICON_CROP = SRC * 0.03
const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const
const reduce = prefersReducedMotion()

let shared: THREE.WebGLRenderer | null = null
let failed = false
let glowTex: THREE.Texture | null = null
let raf = 0
let last = 0
let drawn = 0
let lastItems: readonly PlanetSpec[] = []
const worlds = new Map<string, World>()
const views = new Set<View>()
/** Bumped each time the planets are (re)built, so pictures of them can be taken again. */
let version = 0
const listeners = new Set<() => void>()

/** For useSyncExternalStore: called whenever the planets were (re)built. */
export function subscribePlanets(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** How many times the planets were (re)built; 0 = not yet. */
export const planetsVersion = (): number => version

function built(): void {
  version++
  for (const fn of listeners) fn()
}

function glowTexture(px = 128): THREE.Texture {
  const gc = document.createElement('canvas')
  gc.width = gc.height = px
  const g = gc.getContext('2d')
  if (g) {
    const r = px / 2
    const grad = g.createRadialGradient(r, r, 0, r, r, r)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.25, 'rgba(255,255,255,0.45)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, px, px)
  }
  return new THREE.CanvasTexture(gc)
}

function renderer(): THREE.WebGLRenderer | null {
  if (shared || failed) return shared
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    r.setPixelRatio(1)
    r.setSize(SRC, SRC, false)
    glowTex = glowTexture()
    // after sleep, a GPU reset or a driver update the context is lost: every planet is built again once it is back
    // (a dashboard left open for days must not end with black planets until a reload)
    r.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      traceEvent('webgl-lost', { what: 'planets' })
    })
    r.domElement.addEventListener('webglcontextrestored', () => {
      traceEvent('webgl-back', { what: 'planets' })
      glowTex = glowTexture()
      worlds.clear()
      setPlanets(lastItems)
    })
    shared = r
  } catch {
    failed = true
  }
  return shared
}

// every trace beat says the planets' WebGL state and how many planet canvases are drawn
traceProbe('gl', () => {
  if (shared) return shared.getContext().isContextLost() ? 'lost' : 'ok'
  return failed ? 'failed' : 'none'
})
traceProbe('planets', () => views.size)

/** The reactor: wireframe core, glowing inner core, the two usage rings and a ring of sparks. */
function reactor(a: PlanetSpec, i: number) {
  const col = new THREE.Color(a.hex)
  const grp = new THREE.Group()
  const usable = a.five == null || a.week == null ? 0.25 : Math.min(a.five, a.week) / 100
  const s = 0.65 + 0.45 * usable
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.8 * s, 1),
    new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.7, depthWrite: false }),
  )
  const inner = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42 * s, 0),
    new THREE.MeshBasicMaterial({ color: col, opacity: 0.45, ...additive }),
  )
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: col, opacity: 0.06 + 0.12 * usable, ...additive })
  const glow = new THREE.Sprite(glowMat)
  glow.scale.setScalar(5.5)
  grp.add(core, inner, glow)
  // radius, value, colour, tilt toward the camera, spin, roll (tilted so a half-full ring reads as half)
  const ringSpecs: [number, number | null, string, number, number, number][] = [
    [1.45, a.five, '#00d4ff', 0.7, 0.6, 0],
    [1.9, a.week, '#2dff74', 0.5, -0.25, 0.45],
  ]
  const rings = ringSpecs.map(([r, v, c, tilt, speed, roll]) => {
    const holder = new THREE.Group()
    holder.rotation.set(Math.PI / 2 + tilt, roll, 0)
    grp.add(holder)
    holder.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.03, 8, 160),
        new THREE.MeshBasicMaterial({ color: '#2a4458', opacity: 0.9, ...additive }),
      ),
    )
    const frac = v == null ? 0.0001 : Math.max(0.0001, v / 100)
    const colour = v == null ? '#55636b' : v < 10 ? '#ffb347' : c
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.09, 12, 220, frac * Math.PI * 2),
      new THREE.MeshBasicMaterial({ color: colour, ...additive }),
    )
    holder.add(arc)
    return { arc, speed }
  })
  const M = 160
  const pp = new Float32Array(M * 3)
  for (let k = 0; k < M; k++) {
    const ang = Math.random() * Math.PI * 2
    const rr = 2.3 + Math.random() * 0.5
    pp.set([Math.cos(ang) * rr, (Math.random() - 0.5) * 0.5, Math.sin(ang) * rr], k * 3)
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3))
  const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ color: col, size: 0.07, opacity: 0.4, ...additive }))
  grp.add(sparks)
  const baseGlow = glowMat.opacity
  return {
    grp,
    col,
    tick(t: number, dt: number) {
      grp.position.y = 0.4 + Math.sin(t * 1.1 + i * 1.7) * 0.18
      core.rotation.set(t * 0.3, t * 0.45, 0)
      inner.rotation.set(-t * 0.6, t * 0.2, 0)
      inner.scale.setScalar(1 + 0.04 * Math.sin(t * 0.9 + i))
      for (const ring of rings) ring.arc.rotation.z += dt * ring.speed * (reduce ? 0.15 : 1)
      sparks.rotation.y = t * (a.next ? 0.35 : 0.15)
      glowMat.opacity = baseGlow * (0.95 + 0.05 * Math.sin(t * 0.8 + i))
    },
  }
}

/** The stage's floor: stars, a grid and a scan line running over it. */
function floor(group: THREE.Group, size: number): (t: number) => void {
  const N = 900
  const sp = new Float32Array(N * 3)
  for (let k = 0; k < N; k++) {
    const rr = size * 0.4 + Math.random() * size * 0.6
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(2 * Math.random() - 1)
    sp.set(
      [rr * Math.sin(ph) * Math.cos(th), Math.abs(rr * Math.cos(ph)) * 0.8 - 5, rr * Math.sin(ph) * Math.sin(th)],
      k * 3,
    )
  }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  const stars = new THREE.Points(
    sg,
    new THREE.PointsMaterial({ color: '#9fdcff', size: 0.16, opacity: 0.85, ...additive }),
  )
  const grid = new THREE.GridHelper(size, size, '#1d7fa0', '#0c2733')
  grid.position.y = -2.4
  grid.material.transparent = true
  grid.material.opacity = 0.55
  const scanMat = new THREE.MeshBasicMaterial({ color: '#2ef2ff', opacity: 0.35, side: THREE.DoubleSide, ...additive })
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(size, 0.3), scanMat)
  scan.rotation.x = -Math.PI / 2
  scan.position.y = -2.38
  group.add(stars, grid, scan)
  const half = size / 4
  return (t) => {
    stars.rotation.y = t * 0.01
    scan.position.z = ((t * 5) % (half * 2)) - half
    scanMat.opacity = 0.35 * (1 - Math.abs(scan.position.z) / half)
  }
}

/** The recommended account's beam and the ripples at its foot. */
function beamFor(group: THREE.Group, col: THREE.Color): (t: number) => void {
  const beamMat = new THREE.MeshBasicMaterial({ color: col, opacity: 0.16, side: THREE.DoubleSide, ...additive })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1.1, 18, 40, 1, true), beamMat)
  beam.position.set(0, 6.6, 0)
  group.add(beam)
  const ripples = [0, 1, 2].map((k) => {
    const mat = new THREE.MeshBasicMaterial({ color: col, opacity: 0.6, side: THREE.DoubleSide, ...additive })
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 96), mat)
    m.rotation.x = -Math.PI / 2
    m.position.set(0, -2.37, 0)
    group.add(m)
    return { m, mat, off: k / 3 }
  })
  return (t) => {
    beamMat.opacity = 0.12 + 0.08 * Math.sin(t * 3)
    for (const r of ripples) {
      const p = (t * 0.45 + r.off) % 1
      r.m.scale.setScalar(0.6 + p * 4)
      r.mat.opacity = 0.7 * (1 - p)
    }
  }
}

function world(a: PlanetSpec, i: number, sig: string, r3: THREE.WebGLRenderer): World {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#05080d')
  const fog = new THREE.FogExp2('#05080d', 0.05)
  scene.fog = fog
  const r = reactor(a, i)
  scene.add(r.grp)
  const stage = new THREE.Group()
  scene.add(stage)
  const fl = floor(stage, 60)
  const beam = a.next ? beamFor(stage, r.col) : null
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 200)
  return {
    sig,
    scene,
    tick(t, dt) {
      r.tick(t, dt)
      fl(t)
      beam?.(t)
    },
    render(look, t) {
      stage.visible = look === 'stage'
      fog.density = look === 'stage' ? 0.05 : 0
      if (look === 'stage') {
        const ang = Math.sin(t * 0.12 + i) * 0.5
        cam.position.set(Math.sin(ang) * 8.6, 2.5, Math.cos(ang) * 8.6)
        cam.lookAt(0, 0.5, 0)
      } else {
        cam.position.set(0, 2.4, 8.6)
        cam.lookAt(0, 0.4, 0)
      }
      r3.render(scene, cam)
    },
  }
}

/** What makes a planet look different: a world is rebuilt only when this changes. */
export const planetSig = (a: PlanetSpec, i: number): string =>
  JSON.stringify([a.hex, Math.round(a.five ?? -1), Math.round(a.week ?? -1), a.next, i])

/** The accounts to draw. Rebuilds only the planets that changed and drops the ones that are gone. */
export function setPlanets(items: readonly PlanetSpec[]): void {
  lastItems = items
  const r3 = renderer()
  if (!r3) {
    built() // no WebGL: the accounts still go out, without pictures
    return
  }
  const keep = new Set<string>()
  items.forEach((a, i) => {
    keep.add(a.id)
    const sig = planetSig(a, i)
    const w = worlds.get(a.id)
    if (w?.sig === sig) return
    if (w) disposeTree(w.scene)
    worlds.set(a.id, world(a, i, sig, r3))
  })
  for (const [id, w] of worlds) {
    if (!keep.has(id)) {
      disposeTree(w.scene)
      worlds.delete(id)
    }
  }
  built()
}

/** Only canvases on screen are drawn (a hidden tab is moved off screen with visibility:hidden). */
const onScreen = (cv: HTMLCanvasElement): boolean =>
  typeof cv.checkVisibility === 'function' ? cv.checkVisibility({ visibilityProperty: true }) : cv.offsetParent !== null

function copyTo(cv: HTMLCanvasElement, from: HTMLCanvasElement, look: PlanetLook): void {
  const c = look === 'icon' ? ICON_CROP : 0
  const w = cv.width
  cv.getContext('2d')?.drawImage(from, c, c, SRC - 2 * c, SRC - 2 * c, 0, 0, w, w)
}

function frame(ms: number): void {
  raf = views.size ? requestAnimationFrame(frame) : 0
  const dt = Math.min(0.05, (ms - last) / 1000 || 0) // the time since the last DRAWN frame (ticks run only then)
  // reduced motion: a still picture, painted again once a second (new numbers still show); else 30 a second
  if (!shared || document.hidden || shared.getContext().isContextLost() || ms - drawn < (reduce ? 1000 : FRAME_MS)) {
    return
  }
  drawn = ms
  last = ms
  const t = reduce ? 0 : ms / 1000
  const shown = [...views].filter((v) => onScreen(v.cv))
  if (!shown.length) return
  if (!reduce) for (const w of worlds.values()) w.tick(t, dt)
  for (const [id, w] of worlds) {
    for (const look of ['stage', 'icon'] as const) {
      const mine = shown.filter((v) => v.id === id && v.look === look)
      if (!mine.length) continue
      w.render(look, t)
      for (const v of mine) copyTo(v.cv, shared.domElement, look)
    }
  }
}

/** Draws planet `id` into `cv` on every frame until the returned function is called. */
export function attachPlanet(cv: HTMLCanvasElement, id: string, look: PlanetLook): () => void {
  const v: View = { cv, id, look }
  views.add(v)
  if (!raf) raf = requestAnimationFrame(frame)
  return () => {
    views.delete(v)
  }
}

/** For a plug-in page in a frame (it cannot share this renderer): one still picture of an account's planet. */
export function planetPicture(id: string, px = 52): string | null {
  const w = worlds.get(id)
  if (!w || !shared) return null
  w.render('icon', 0)
  const cv = document.createElement('canvas')
  cv.width = cv.height = px
  copyTo(cv, shared.domElement, 'icon')
  return cv.toDataURL('image/png')
}
