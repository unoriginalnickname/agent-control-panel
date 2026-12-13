import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WarnUnderField } from './WarnUnderField'

function Field({ onChange }: { onChange: (percent: number) => void }) {
  const [value, setValue] = useState(20)
  return (
    <WarnUnderField
      value={value}
      onChange={(percent) => {
        setValue(percent)
        onChange(percent)
      }}
    />
  )
}

describe('WarnUnderField', () => {
  it('can be emptied and retyped, and applies only usable numbers', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Field onChange={onChange} />)
    const box = screen.getByRole('spinbutton', { name: /Warn when usage left is under/ })
    expect(box).toHaveValue(20)
    await user.clear(box)
    expect(box).toHaveValue(null)
    expect(onChange).not.toHaveBeenCalled()
    await user.type(box, '35')
    expect(onChange).toHaveBeenLastCalledWith(35)
    expect(box).toHaveValue(35)
  })

  it('shows the setting again when left empty or out of range', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Field onChange={onChange} />)
    const box = screen.getByRole('spinbutton')
    await user.clear(box)
    await user.tab()
    expect(box).toHaveValue(20)
    expect(onChange).not.toHaveBeenCalled()
    await user.clear(box)
    await user.type(box, '500')
    await user.tab()
    expect(box).toHaveValue(50)
    expect(onChange).toHaveBeenLastCalledWith(50)
  })
})
