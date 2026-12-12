import type { BacklogCard } from '../../api/types'
import { seeded } from './seeded'

export type GalaxyGroup = 'waiting' | 'progress' | 'blocked' | 'planned' | 'hold' | 'closed'

/** Every card is a point of a three-armed galaxy, coloured by its group. */
export const GALAXY: readonly { key: GalaxyGroup; label: string; hex: string }[] = [
  { key: 'waiting', label: 'Waiting on you', hex: '#ff9a3c' },
  { key: 'progress', label: 'In progress', hex: '#6dfc9b' },
  { key: 'blocked', label: 'Blocked', hex: '#ff4d6d' },
  { key: 'planned', label: 'Planned', hex: '#e8f4ff' },
  { key: 'hold', label: 'On hold', hex: '#5a6b78' },
  { key: 'closed', label: 'Closed', hex: '#2f6f9a' },
]

export const groupHex = (k: GalaxyGroup): string => GALAXY.find((g) => g.key === k)?.hex ?? '#ffffff'

export function galaxyGroup(c: Pick<BacklogCard, 'open' | 'status' | 'waiting'>): GalaxyGroup {
  if (!c.open) return 'closed'
  if (c.status === 'Blocked') return 'blocked'
  if (c.waiting) return 'waiting'
  if (c.status === 'In Progress') return 'progress'
  if (c.status === 'On Hold') return 'hold'
  return 'planned'
}

/** How many cards are in each group. */
export function groupCounts(cards: readonly BacklogCard[]): Partial<Record<GalaxyGroup, number>> {
  const counts: Partial<Record<GalaxyGroup, number>> = {}
  for (const c of cards) {
    const g = galaxyGroup(c)
    counts[g] = (counts[g] ?? 0) + 1
  }
  return counts
}

/** Where each group sits: [inner radius, outer radius, point size]. Closed cards are the dust in the arms. */
export const PLACE: Record<GalaxyGroup, readonly [number, number, number]> = {
  closed: [2.6, 10, 0.22],
  planned: [0.9, 3.2, 0.32],
  hold: [0.9, 3.4, 0.3],
  blocked: [0.6, 1.6, 0.55],
  progress: [0.5, 1.4, 0.6],
  waiting: [0.8, 2.6, 0.75],
}

export type Vec3 = [number, number, number]

/** A point on one of the three arms at radius r (the arm winds outward). */
function onArm(arm: number, r: number, jitter: number, lift: number): Vec3 {
  const a = (arm * Math.PI * 2) / 3 + r * 0.9 + (jitter - 0.5) * 0.5
  return [Math.cos(a) * r, (lift - 0.5) * 0.25 * (1 + r * 0.1), Math.sin(a) * r]
}

/** Card n's star: always the same place for the same card and group. */
export function starAt(n: number, group: GalaxyGroup): Vec3 {
  const [r0, r1] = PLACE[group]
  const r = r0 + Math.pow(seeded(n), group === 'closed' ? 0.8 : 1) * (r1 - r0)
  return onArm(n % 3, r, seeded(n + 0.37), seeded(n + 0.71))
}

/** Faint dust between the arms (not cards); seeded, so it does not jump either. */
export function dustPoints(count = 1400): Vec3[] {
  const out: Vec3[] = []
  for (let i = 0; i < count; i++)
    out.push(onArm(i % 3, 1.5 + seeded(i + 5000) * 9.5, seeded(i + 6000), seeded(i + 7000)))
  return out
}

/** Live work in the galaxy: an agent on a card, or a running driver, in its account's colour. */
export interface GalaxyMark {
  card: number
  hex: string
}

export interface Satellite {
  card: number
  hex: string
  centre: Vec3
  r: number
  speed: number
  phase: number
  tilt: number
}

/** One satellite per agent on a card; several on one card circle it on wider, slower orbits. */
export function satellites(agents: readonly GalaxyMark[], where: ReadonlyMap<number, Vec3>): Satellite[] {
  return agents
    .filter((s) => where.has(s.card))
    .map((s, i) => {
      const k = agents.filter((o) => o.card === s.card).indexOf(s)
      return {
        card: s.card,
        hex: s.hex,
        centre: where.get(s.card) ?? [0, 0, 0],
        r: 0.32 + 0.12 * k,
        speed: 1.5 - 0.25 * k,
        phase: seeded(s.card + i) * 6.28,
        tilt: 0.5 + seeded(s.card + k * 3.1) * 0.9,
      }
    })
}

/** A satellite's place at time t (s). */
export function orbitAt(s: Satellite, t: number): Vec3 {
  const a = s.phase + t * s.speed
  const [cx, cy, cz] = s.centre
  return [cx + Math.cos(a) * s.r, cy + Math.sin(a) * s.r * Math.sin(s.tilt), cz + Math.sin(a) * s.r * Math.cos(s.tilt)]
}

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
