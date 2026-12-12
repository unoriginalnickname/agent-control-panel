import { useCallback, useEffect, useRef, useState } from 'react'
import type { NeedItem } from '../../api/types'
import { storage } from '../../lib/storage'
import { alertTab, freshNeeds, notesFor } from './alertKey'

/**
 * Alerts for a page left in the background:
 *  - the browser tab's title carries the Needs you count: "(3) <title>", the title being VITE_TITLE (index.html's);
 *  - with alerts on (the header button; the browser asks once), every NEW item is a desktop notification, each item
 *    once: the ones already seen are kept in localStorage, and the first reading after the page opens only records
 *    what is there (no burst of old news on every reload).
 * A click on a notification brings the hub forward on the item's tab.
 */
const SEEN = 'hub-alerts-seen'
const ON = 'hub-alerts'
const TITLE = import.meta.env.VITE_TITLE

const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

export interface Alerts {
  supported: boolean
  on: boolean
  denied: boolean
  toggle: () => void
}

export function useAlerts(needs: NeedItem[] | undefined, pick: (tab: string) => void): Alerts {
  const supported = typeof Notification !== 'undefined'
  const [on, setOn] = useState(() => supported && Notification.permission === 'granted' && storage.get(ON) !== 'off')
  const first = useRef(true)

  const count = needs?.length ?? 0
  useEffect(() => {
    document.title = count ? `(${count}) ${TITLE}` : TITLE
  }, [count])

  useEffect(() => {
    if (!needs) return
    const seen = new Set(storage.getJson<string[]>(SEEN, [], isStringList))
    const { fresh, keys } = freshNeeds(needs, seen)
    storage.set(SEEN, JSON.stringify(keys))
    if (first.current) {
      first.current = false
      if (seen.size === 0) return
    }
    if (!on || !fresh.length || Notification.permission !== 'granted') return
    for (const n of notesFor(fresh)) {
      try {
        const note = new Notification(n.title, { body: n.body, tag: n.tag, silent: false })
        note.onclick = () => {
          window.focus()
          pick(n.item ? alertTab(n.item) : 'agents')
          note.close()
        }
      } catch {
        // the browser refused (rare): the title still counts
      }
    }
  }, [needs, on, pick])

  const toggle = useCallback(() => {
    if (!supported) return
    if (on) {
      setOn(false)
      storage.set(ON, 'off')
      return
    }
    const yes = () => {
      setOn(true)
      storage.set(ON, 'on')
    }
    if (Notification.permission === 'granted') yes()
    else
      void Notification.requestPermission().then((p) => {
        if (p === 'granted') yes()
      })
  }, [on, supported])

  return { supported, on, toggle, denied: supported && Notification.permission === 'denied' }
}
