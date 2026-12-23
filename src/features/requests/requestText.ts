import type { AgentRequest, SkippedLine } from '../../api/types'
import { resetText } from '../../lib/fmt'

/** The cards of everybody who asked, each once; an agent without a card by its name. */
export const askedBy = (r: AgentRequest): string[] => [...new Set(r.asks.map((a) => a.card ?? a.agent ?? 'unknown'))]

/** One who asked: card, agent and time. An agent's name mostly begins with its card, which is then said once. */
export function whoAsked(a: Pick<SkippedLine, 'agent' | 'card' | 'at'>, now: number): string {
  const { agent, card } = a
  const named = card && agent?.toLowerCase().startsWith(card.toLowerCase()) && !/^\d/.test(agent.slice(card.length))
  return [named ? null : card, agent ?? 'card note', resetText(a.at, now)].filter(Boolean).join(' · ')
}

/** A request as a line of a list to choose from. */
export const inShort = (text: string): string => (text.length > 90 ? `${text.slice(0, 89).trimEnd()}…` : text)

export function stateText(r: AgentRequest): string {
  if (r.state === 'card') return `card made: ${r.card ?? '?'}`
  return r.state
}
