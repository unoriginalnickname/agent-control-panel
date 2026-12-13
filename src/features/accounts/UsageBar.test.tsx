import { describe, expect, it } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { UsageBar } from './UsageBar'

const colourOf = (value: number | null, warnUnder: number) => {
  const { container } = renderWithAccounts(
    <UsageBar label="5 h" value={value} sub="" color="blue" />,
    accounts({ warnUnder }),
  )
  return container.querySelector('i')?.style.background
}

describe('UsageBar', () => {
  it("turns to the warning colour under the user's number", () => {
    expect(colourOf(19, 20)).toBe('var(--warn)')
    expect(colourOf(20, 20)).toBe('blue')
    expect(colourOf(19, 10)).toBe('blue')
    expect(colourOf(0, 0)).toBe('blue')
    expect(colourOf(null, 20)).toBe('blue')
  })
})
