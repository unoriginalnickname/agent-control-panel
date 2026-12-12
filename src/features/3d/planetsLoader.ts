/**
 * The front door to planets.ts, which carries three.js: that is fetched the first time a planet is wanted, so the page
 * paints before it. Same calls as planets.ts. If it cannot be fetched, the page goes on as it does without WebGL.
 */
import type * as Planets from './planets'
import type { PlanetLook, PlanetSpec } from './planets'

export type { PlanetLook, PlanetSpec }

let planets: typeof Planets | null = null
let loading: Promise<void> | null = null
let failed = false
/** The accounts asked for while planets.ts was on its way. */
let wanted: readonly PlanetSpec[] | null = null
const listeners = new Set<() => void>()

const tell = (): void => {
  for (const fn of listeners) fn()
}

function load(): Promise<void> {
  loading ??= import('./planets').then(
    (m) => {
      planets = m
      m.subscribePlanets(tell)
      if (wanted) m.setPlanets(wanted)
    },
    () => {
      failed = true
      tell()
    },
  )
  return loading
}

export function subscribePlanets(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** 0 = not built yet. A failed load counts as built: the accounts still go out, without pictures. */
export const planetsVersion = (): number => (planets ? planets.planetsVersion() : failed ? 1 : 0)

export function setPlanets(items: readonly PlanetSpec[]): void {
  wanted = items
  if (planets) planets.setPlanets(items)
  else void load()
}

export function attachPlanet(cv: HTMLCanvasElement, id: string, look: PlanetLook): () => void {
  let gone = false
  let detach: (() => void) | undefined
  void load().then(() => {
    if (!gone) detach = planets?.attachPlanet(cv, id, look)
  })
  return () => {
    gone = true
    detach?.()
  }
}

export const planetPicture = (id: string): string | null => planets?.planetPicture(id) ?? null
