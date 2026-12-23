import { useMemo, useRef } from 'react'
import type { Plugin } from '../../api/types'
import { usePluginLink, type LinkHandlers } from '../plugins/usePluginLink'

const NOTHING = {}

/**
 * A board's page in its frame. It may ask the hub for one thing: the Start sheet of the card that is open in it
 * (public/board-start.js, which the hub's server adds to the page).
 */
export function BoardFrame({
  title,
  url,
  hidden,
  handlers,
}: {
  title: string
  url: string
  hidden: boolean
  handlers: LinkHandlers
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const board = useMemo<Pick<Plugin, 'page' | 'uses' | 'gives'>>(
    () => ({ page: url, uses: [], gives: ['sheet'] }),
    [url],
  )
  usePluginLink(frame, board, NOTHING, handlers)
  return (
    <iframe
      ref={frame}
      title={title}
      src={url}
      className="plugin-frame"
      allow="clipboard-read; clipboard-write"
      hidden={hidden}
    />
  )
}
