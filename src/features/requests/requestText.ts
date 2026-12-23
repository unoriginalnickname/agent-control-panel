import type { AgentRequest } from '../../api/types'

/** The cards of everybody who asked, each once; an agent without a card by its name. */
export const askedBy = (r: AgentRequest): string[] => [...new Set(r.asks.map((a) => a.card ?? a.agent ?? 'unknown'))]

export function stateText(r: AgentRequest): string {
  if (r.state === 'card') return `card made: ${r.card ?? '?'}`
  return r.state
}
