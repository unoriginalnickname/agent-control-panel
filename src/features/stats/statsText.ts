/** How the numbers of the Stats tab are written and sorted. */

/** A large count in short: `950`, `149k`, `2.3M`; unknown = empty. */
export function short(v: number | null | undefined): string {
  if (v == null) return ''
  if (v < 1000) return String(Math.round(v))
  if (v < 999_500) return `${Math.round(v / 1000)}k`
  return `${(v / 1_000_000).toFixed(1)}M`
}

/** The mean of the numbers that are there, or null. */
export function mean(values: readonly (number | null)[]): number | null {
  const known = values.filter((v): v is number => v != null)
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null
}

export type SortValue = number | string | null

/** Rows in the order of one column; a row with no value goes last in both directions. */
export function sortRows<R>(rows: readonly R[], value: (r: R) => SortValue, down: boolean): R[] {
  const sign = down ? -1 : 1
  return [...rows].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    if (x == null || x === '') return y == null || y === '' ? 0 : 1
    if (y == null || y === '') return -1
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y)
    return sign * String(x).localeCompare(String(y), undefined, { numeric: true })
  })
}
