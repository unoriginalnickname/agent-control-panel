import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NOW, testRun } from '../../../test/fixtures'
import type { TestRun } from '../../api/types'
import { TestsNotice } from './TestsNotice'
import { TestsTab } from './TestsTab'

const page = (id: string) => `https://tests.example/${id}/review.html`
const run = (id: string, over: Partial<TestRun> = {}) => testRun({ id, page: page(id), ...over })

describe('TestsTab', () => {
  const show = (runs: TestRun[] | null, over: Partial<Parameters<typeof TestsTab>[0]> = {}) => (
    <TestsTab shown runs={runs} error={null} now={NOW} picked={null} onPick={() => undefined} {...over} />
  )
  const frame = () => screen.getByTitle(/^Result page/)

  it('lists the runs with card, result and what failed, and frames the newest page', () => {
    const offline = run('a', { name: 'All offline tests', card: null, title: '', pictures: false, page: null })
    render(show([offline, run('b', { result: 'fail', fail: 'the soup is cold' }), run('c')]))
    const rows = screen.getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('12:00PassedAll offline tests2 min')
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(rows[1]).toHaveTextContent('FailedTASK-7, Test group soup SOUP - a soup for Mondaythe soup is cold')
    expect(frame()).toHaveAttribute('src', page('b'))
  })

  it('follows a new run, but stays on one picked by hand', () => {
    const { rerender } = render(show([run('b')]))
    rerender(show([run('c', { result: 'running', seconds: null }), run('b')]))
    expect(frame()).toHaveAttribute('src', page('c'))
    rerender(show([run('c'), run('b')], { picked: 'b' }))
    expect(frame()).toHaveAttribute('src', page('b'))
    rerender(show([run('d'), run('c'), run('b')], { picked: 'b' }))
    expect(frame()).toHaveAttribute('src', page('b'))
  })

  it('keeps the same frame while its run goes on', () => {
    const { rerender } = render(show([run('b', { result: 'running' })]))
    const before = frame()
    rerender(show([run('b')]))
    expect(frame()).toBe(before)
  })

  it('picks a run by hand, and follows again when the newest is picked', async () => {
    const user = userEvent.setup()
    const onPick = vi.fn()
    render(show([run('c', { name: 'Newest' }), run('b', { name: 'Older' })], { onPick }))
    await user.click(screen.getByRole('button', { name: /Older/ }))
    await user.click(screen.getByRole('button', { name: /Newest/ }))
    expect(onPick.mock.calls).toEqual([['b'], [null]])
  })

  it('says when there is nothing to show', () => {
    const { rerender } = render(show(null, { error: 'down' }))
    expect(screen.getByText('Not read: down')).toBeInTheDocument()
    rerender(show([]))
    expect(screen.getByText('No tests have run yet.')).toBeInTheDocument()
  })
})

describe('TestsNotice', () => {
  const going = (id: string, over: Partial<TestRun> = {}) => run(id, { result: 'running', seconds: null, ...over })
  const show = (runs: TestRun[], open = false, onShow = () => undefined) => (
    <TestsNotice runs={runs} open={open} onShow={onShow} />
  )
  const notice = () => screen.queryByRole('status')

  it('stands there for a run with pictures only, and goes when it ends', () => {
    const { rerender } = render(show([going('a', { pictures: false }), run('b')]))
    expect(notice()).not.toBeInTheDocument()
    rerender(show([going('c')]))
    expect(notice()).toHaveTextContent('Tests are running: TASK-7, Test group soup')
    expect(document.body).toHaveFocus()
    rerender(show([run('c')]))
    expect(notice()).not.toBeInTheDocument()
  })

  it('does not come back for a dismissed run, also after a reload or another run', async () => {
    const user = userEvent.setup()
    const first = render(show([going('b'), going('a')]))
    expect(notice()).toHaveTextContent('(+1)')
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(notice()).not.toBeInTheDocument()
    first.unmount()
    const { rerender } = render(show([going('b'), going('a')]))
    expect(notice()).not.toBeInTheDocument()
    rerender(show([going('c'), going('a')]))
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    rerender(show([run('c'), going('a')]))
    expect(notice()).not.toBeInTheDocument()
  })

  it('says nothing while the tab is open, nor afterwards about a run that was in view there', () => {
    const { rerender } = render(show([going('a')], true))
    expect(notice()).not.toBeInTheDocument()
    rerender(show([going('a')]))
    expect(notice()).not.toBeInTheDocument()
    rerender(show([going('b'), going('a')]))
    expect(notice()).toBeInTheDocument()
  })
})
