import type { Costs } from '../api/types'
import { useApi } from '../hooks/useApi'
import { useInterval } from '../hooks/useInterval'

/** The server rescans the spend every 2 minutes; the page reads it as often. */
const RESCAN_MS = 120000
/** While the server's first scan runs (about 20 s), the page asks again this often. */
const FIRST_SCAN_MS = 5000

/** The spend index (GET /api/costs). */
export function useCosts(): Costs | null {
  const costs = useApi<Costs>('/api/costs', null)
  useInterval(costs.reload, FIRST_SCAN_MS, !costs.data?.accounts)
  useInterval(costs.reload, RESCAN_MS)
  return costs.data
}
