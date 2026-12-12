import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NeedItem } from '../../api/types'
import { useAlerts } from './useAlerts'

const shown: { title: string; body?: string; onclick?: () => void }[] = []

class FakeNotification {
  static permission: NotificationPermission = 'granted'
  static requestPermission = vi.fn(() => Promise.resolve<NotificationPermission>('granted'))
  onclick: (() => void) | null = null
  constructor(
    public title: string,
    opts: NotificationOptions,
  ) {
    const self = { title, body: opts.body, onclick: () => this.onclick?.() }
    shown.push(self)
  }
  close = vi.fn()
}

const need = (card: number): NeedItem => ({ kind: 'review', text: `card ${card}`, card })

beforeEach(() => {
  shown.length = 0
  FakeNotification.permission = 'granted'
  vi.stubGlobal('Notification', FakeNotification)
})

describe('useAlerts', () => {
  it('announces nothing at the first reading ever, then only what is new', () => {
    const pick = vi.fn()
    const { rerender } = renderHook(({ needs }) => useAlerts(needs, pick), { initialProps: { needs: [need(1)] } })
    expect(shown).toHaveLength(0)
    rerender({ needs: [need(1), need(2)] })
    expect(shown.map((n) => n.title)).toEqual(['Ready for your review: TASK-2'])
    act(() => {
      shown[0]?.onclick?.()
    })
    expect(pick).toHaveBeenCalledWith('backlog')
  })

  it('does not announce again after a reload', () => {
    renderHook(() => useAlerts([need(1)], vi.fn())).unmount()
    renderHook(() => useAlerts([need(1)], vi.fn()))
    expect(shown).toHaveLength(0)
  })

  it('can be switched off and on, asking the browser once', async () => {
    FakeNotification.permission = 'default'
    const { result } = renderHook(() => useAlerts([], vi.fn()))
    expect(result.current.on).toBe(false)
    await act(async () => {
      result.current.toggle()
      await Promise.resolve()
    })
    expect(FakeNotification.requestPermission).toHaveBeenCalled()
    expect(result.current.on).toBe(true)
    act(() => {
      result.current.toggle()
    })
    expect(result.current.on).toBe(false)
    expect(localStorage.getItem('hub-alerts')).toBe('off')
  })

  it('counts what needs the owner in the window title', () => {
    const { rerender } = renderHook(({ needs }) => useAlerts(needs, vi.fn()), { initialProps: { needs: [need(1)] } })
    expect(document.title).toBe(`(1) ${import.meta.env.VITE_TITLE}`)
    rerender({ needs: [] })
    expect(document.title).toBe(import.meta.env.VITE_TITLE)
  })
})
