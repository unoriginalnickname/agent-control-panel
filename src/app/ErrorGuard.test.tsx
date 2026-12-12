import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ErrorGuard } from './ErrorGuard'

function Broken(): never {
  throw new Error('the planets fell')
}

it('shows what broke and a Reload instead of a blank page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('{}'))),
  )
  render(
    <ErrorGuard>
      <Broken />
    </ErrorGuard>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('The hub page hit an error')
  expect(screen.getByText(/the planets fell/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
})

it('shows its children while nothing is wrong', () => {
  render(
    <ErrorGuard>
      <p>fine</p>
    </ErrorGuard>,
  )
  expect(screen.getByText('fine')).toBeInTheDocument()
})
