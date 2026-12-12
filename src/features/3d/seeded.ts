/** A pseudo-random number in [0, 1) from a seed: the same card always lands in the same place. */
export function seeded(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}
