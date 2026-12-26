import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { fakeServer } from '../../../test/api'
import { look } from '../../../test/fixtures'
import type { LaunchOptions } from '../../api/types'
import type { Accounts } from '../accounts/AccountsContext'
import { NewAgentDialog } from './NewAgentDialog'

const launchOptions: LaunchOptions = {
  folder: '/work/site',
  profile: 'lean',
  profiles: [
    { id: 'lean', label: 'Lean' },
    { id: 'deep', label: 'Deep' },
  ],
  account: null,
  accounts: [
    { id: 'a1', label: 'Aurora', startable: true },
    { id: 'a2', label: 'Borealis', startable: false, reason: 'logged out' },
  ],
}
const looks = [look({ rec: true }), look({ id: 'a2', name: 'Borealis', bad: true, status: 'expired' })]

function setup(over: Partial<Accounts> = {}) {
  const props = { launchOptions, onStarted: vi.fn(), onClose: vi.fn() }
  renderWithAccounts(<NewAgentDialog {...props} />, accounts({ looks, ...over }))
  return { ...props, user: userEvent.setup() }
}

describe('NewAgentDialog', () => {
  it('opens with the defaults filled in and Start focused', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'New session' })).toBeInTheDocument()
    expect(screen.getByLabelText('Folder')).toHaveValue('/work/site')
    expect(screen.getByRole('combobox', { name: 'Profile' })).toHaveValue('lean')
    expect(screen.getByRole('combobox', { name: 'Account' })).toHaveValue('a1')
    expect(screen.getByRole('button', { name: 'Start session' })).toHaveFocus()
    expect(screen.getByText(/Recommended/)).toHaveTextContent('Recommended Aurora · 60% usable')
  })

  it('says each account state and disables the ones that cannot start', () => {
    setup()
    expect(screen.getByRole('option', { name: 'Aurora · recommended, 60% usable (week)' })).toBeEnabled()
    expect(screen.getByRole('option', { name: 'Borealis · logged out' })).toBeDisabled()
  })

  it('with none recommended, picks nothing and waits', async () => {
    const { user } = setup({ recommendedId: undefined })
    const start = screen.getByRole('button', { name: 'Start session' })
    expect(screen.getByRole('combobox', { name: 'Account' })).toHaveValue('')
    expect(start).toBeDisabled()
    expect(screen.getByText(/No account can start now/)).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Account' }), 'a1')
    expect(start).toBeEnabled()
  })

  it('starts the agent and closes', async () => {
    const server = fakeServer({ 'POST /api/launch': { ok: true, tab: 't9', name: 'site-agent', account: 'a1' } })
    const { user, onStarted, onClose } = setup()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Profile' }), 'deep')
    await user.click(screen.getByRole('button', { name: 'Start session' }))
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
    expect(server.posts).toEqual([['/api/launch', { folder: '/work/site', profile: 'deep', account: 'a1' }]])
    expect(onStarted).toHaveBeenCalledWith({ text: 'Started site-agent on Aurora.', tab: 't9' })
  })

  it('says that a slow agent is still starting', async () => {
    fakeServer({ 'POST /api/launch': { ok: true, tab: 't9', name: 'site-agent', account: 'a1', state: 'starting' } })
    const { user, onStarted } = setup()
    await user.click(screen.getByRole('button', { name: 'Start session' }))
    await waitFor(() => {
      expect(onStarted).toHaveBeenCalledWith({
        text: 'Started site-agent on Aurora. It is still starting: look at its tab.',
        tab: 't9',
      })
    })
  })

  it('stays open and says why when the start fails', async () => {
    fakeServer({ 'POST /api/launch': { status: 502, body: { error: 'the terminal is down' } } })
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Start session' }))
    expect(await screen.findByText('the terminal is down')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on Escape and on the ×', async () => {
    const { user, onClose } = setup()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('fills the folder from the folder dialog', async () => {
    fakeServer({ 'POST /api/pick-folder': { folder: '/work/other' } })
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Browse…' }))
    await waitFor(() => {
      expect(screen.getByLabelText('Folder')).toHaveValue('/work/other')
    })
  })
})
