/** A small seeded random generator (mulberry32): the demo shows the same backlog on every load. */
export type Random = () => number

export function random(seed: number): Random {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One item of a non-empty list. */
export function pick<T>(r: Random, list: readonly T[]): T {
  const v = list[Math.floor(r() * list.length)]
  if (v === undefined) throw new Error('pick from an empty list')
  return v
}

/** A whole number in [lo, hi]. */
export const between = (r: Random, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1))
