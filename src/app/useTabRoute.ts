import { useCallback, useEffect, useState } from 'react'
import { hashFor, tabFromLocation } from './tabs'

/**
 * The open tab, kept in the address hash (bookmarks, back/forward), and every tab opened so far (a tab stays mounted
 * once opened, so a framed page keeps its place).
 */
export function useTabRoute(): { tab: string; opened: ReadonlySet<string>; pick: (id: string) => void } {
  const [tab, setTab] = useState(tabFromLocation)
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set([tab, 'agents']))
  const pick = useCallback((id: string) => {
    setTab(id)
    setOpened((s) => (s.has(id) ? s : new Set(s).add(id)))
    history.replaceState(null, '', hashFor(id))
  }, [])
  useEffect(() => {
    const onHash = () => {
      pick(tabFromLocation())
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('hashchange', onHash)
    }
  }, [pick])
  return { tab, opened, pick }
}
