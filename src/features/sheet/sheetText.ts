import type { CardSpend, Costs, SheetKind, SheetRequest } from '../../api/types'

export const KIND_TITLE: Record<SheetKind, string> = {
  work: 'Start an agent on this card',
  review: 'Review this card with an agent',
  continue: 'Continue from a handoff',
}

/** Under a start that got no answer in time. */
export const STILL_COMING =
  'Still coming: the terminal is slow to open it. This page says where it is as soon as it is there.'

/** What the sheet is for, as far as the request itself says it: until the draft is in, and when there is none. */
export function requestName(req: SheetRequest): string {
  if (req.card == null) return 'Handoff'
  return /^\d+$/.test(String(req.card)) ? `Card ${req.card}` : String(req.card)
}

/** The draft's address: GET /api/launch with the request's set fields. */
export function draftUrl(req: SheetRequest): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(req)) if (v != null) q.set(k, String(v))
  return `/api/launch?${q.toString()}`
}

/** What has been spent on the card so far, when it is at least a cent. */
export function cardSpend(costs: Costs | null, card: number | string | null | undefined): CardSpend | null {
  if (card == null) return null
  const c = costs?.cards?.find((x) => x.card === card)
  return c && c.usd >= 0.01 ? c : null
}
