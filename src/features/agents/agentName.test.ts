import { describe, expect, it } from 'vitest'
import { tab } from '../../../test/fixtures'
import { agentName, oneLine, shortName, wholeName } from './agentName'

const card = {
  card: 'DEV-7',
  kind: 'review',
  title: 'SOUP-POT - one look at the pot says whether there is soup',
  at: '2026-12-26 20:08:15',
}

describe('agentName', () => {
  it('calls an agent on a card by plain words and its kind of work', () => {
    const n = agentName(tab('1', { name: 'DEV-7 SOUP-POT · 20:08' }), card)
    expect(shortName(n)).toBe('Soup pot: review')
    expect(wholeName(n)).toBe(
      'Soup pot: review\none look at the pot says whether there is soup\nDEV-7 · SOUP-POT · started 20:08',
    )
    expect(oneLine(n)).not.toContain('\n')
  })

  it('says work for a start that continues, fix for a fix', () => {
    expect(agentName(tab('1'), { ...card, kind: 'continue' }).kind).toBe('work')
    expect(agentName(tab('1'), { ...card, kind: 'fix' }).kind).toBe('fix')
  })

  it('keeps how the title writes a word, and words with digits', () => {
    const title = 'POT-2L-BBQ-LID - Make the lid fit the BBQ pot'
    expect(agentName(tab('1'), { ...card, title }).words).toBe('Pot 2L BBQ lid')
  })

  it('keeps a name the owner typed exactly, with the card still in the whole name', () => {
    const n = agentName(tab('1', { name: 'my SOUP', label: 'my SOUP' }), card)
    expect(shortName(n)).toBe('my SOUP')
    expect(wholeName(n)).toContain('DEV-7')
  })

  it('takes a title without a code word as it is, and the tab name when there is no card or no title', () => {
    expect(agentName(tab('1'), { ...card, title: 'Fix the soup' }).words).toBe('Fix the soup')
    expect(agentName(tab('1', { name: 'development · 21:30' }), undefined).words).toBe('development · 21:30')
    expect(agentName(tab('1', { name: 'DEV-7 SOUP-POT' }), { ...card, title: '' }).words).toBe('DEV-7 SOUP-POT')
  })
})
