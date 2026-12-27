import type { TabCard } from '../../api/types'
import type { TermTab } from '../plugins/messages'

/** What the page calls an agent. The tab's stored name is never changed: tools and reports find a tab by it. */
export interface AgentName {
  /** The words in a row: the owner's own name, else the card's short words, else the tab's name. */
  words: string
  /** The kind of work on the card ('' = none, or a typed name). Kept apart so a cut row still shows it. */
  kind: string
  /** The card's whole title sentence ('' = no card). */
  about: string
  /** Card number, code word and start time ('' = no card). */
  ref: string
}

const KINDS: Partial<Record<string, string>> = { review: 'review', fix: 'fix' }

/** 'POT-2L-BBQ-LID' as words: 'Pot 2L BBQ lid'. A word the title itself writes keeps that writing. */
function plain(code: string, sentence: string): string {
  const written = new Map(sentence.split(/[^\p{L}\p{N}]+/u).map((w) => [w.toLowerCase(), w]))
  const words = code.split('-').map((part) => {
    if (/\d/.test(part)) return part
    const low = part.toLowerCase()
    const w = written.get(low)
    // a capital after the first letter (BBQ, SoupBot) is the word's own writing, a first one may only start the title
    return w && /.\p{Lu}/u.test(w) ? w : low
  })
  const said = words.join(' ')
  return said.charAt(0).toUpperCase() + said.slice(1)
}

/** `HH:MM` of a launch.log time ('2026-12-26 20:08:15'); '' when there is none. */
const clock = (at: string | null | undefined): string => /\d\d:\d\d/.exec(at ?? '')?.[0] ?? ''

export function agentName(tab: TermTab, card: TabCard | undefined): AgentName {
  if (!card) return { words: tab.label || tab.name, kind: '', about: '', ref: '' }
  // 'CODE-WORD - the sentence'; a title without a code word is its own words
  const parts = /^([A-Z0-9]+(?:-[A-Z0-9]+)*) - (.+)$/s.exec(card.title)
  const code = parts?.[1] ?? ''
  const about = parts?.[2] ?? card.title
  const started = clock(card.at)
  const ref = [card.card, code, started && `started ${started}`].filter(Boolean).join(' · ')
  if (tab.label) return { words: tab.label, kind: '', about, ref }
  const words = code ? plain(code, about) : about || tab.name
  return { words, kind: KINDS[card.kind] ?? 'work', about: words === about ? '' : about, ref }
}

/** The name as one string: 'Account icon: review'. */
export const shortName = (n: AgentName): string => (n.kind ? `${n.words}: ${n.kind}` : n.words)

/** The whole of it, the name first: what a hover shows. */
export const wholeName = (n: AgentName): string => [shortName(n), n.about, n.ref].filter(Boolean).join('\n')

/** The whole of it on one line: a terminal's title bar. */
export const oneLine = (n: AgentName): string => [shortName(n), n.about, n.ref].filter(Boolean).join(' · ')
