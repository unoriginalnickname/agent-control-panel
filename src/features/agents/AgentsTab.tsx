import { VoiceInput } from './VoiceInput'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Notice } from '../../lib/notice'
import type { LaunchOptions, Plugin } from '../../api/types'
import { framedPage } from '../../lib/watch'
import { AccountsButton } from '../accounts/AccountsButton'
import { useAccounts } from '../accounts/AccountsContext'
import { NewAgentDialog } from './NewAgentDialog'
import { TerminalDropZone, type Box } from './TerminalDropZone'
import { TerminalOff } from './TerminalOff'
import { Toast } from './Toast'
import { AgentTree } from './tree/AgentTree'
import type { LinkHandlers, LinkValues } from '../plugins/usePluginLink'
import { useTerminal } from './useTerminal'

export interface AgentsTabProps {
  /** Whether the Agents tab is the one on screen. */
  shown: boolean
  launchOptions: LaunchOptions | null
  plugin: Plugin | undefined
  /** What the terminal page is kept told (accounts, theme). */
  linkValues: LinkValues
  /** What any plug-in page may ask of the hub (open the Start sheet, show a tab). */
  linkHandlers: LinkHandlers
  notice: Notice | null
  onNotice: (n: Notice | null) => void
}

/**
 * The Agents tab: the workspace fills the width (the agent list beside the terminal plug-in; the list's + opens New
 * agent over it). Accounts opens over the workspace.
 */
export function AgentsTab({
  shown,
  launchOptions,
  plugin,
  linkValues,
  linkHandlers,
  notice,
  onNotice,
}: AgentsTabProps) {
  const { looks, everyday } = useAccounts()
  const frame = useRef<HTMLIFrameElement>(null)
  const terminal = useTerminal(frame, plugin, linkValues, shown, linkHandlers)
  const [adding, setAdding] = useState(false)
  // a row being dragged, and where the terminal's frame is (its drop zone lies over it)
  const [drag, setDrag] = useState<{ id: string; box: Box } | null>(null)
  const page = plugin?.running && plugin.page ? framedPage(plugin.page) : null
  const tree = page ? terminal.tree : null

  const selected = tree?.tabs.find((t) => t.id === tree.active && t.alive)
  const session = selected && terminal.voice?.[selected.id]

  // opening the tab shows the workspace
  useEffect(() => {
    if (shown) window.scrollTo({ top: 0 })
  }, [shown])

  const onDrag = (id: string | null) => {
    const f = frame.current
    setDrag(
      id && f
        ? { id, box: { left: f.offsetLeft, top: f.offsetTop, width: f.offsetWidth, height: f.offsetHeight } }
        : null,
    )
  }
  const onDrop = (id: string, x: number, y: number) => {
    const f = frame.current?.getBoundingClientRect()
    setDrag(null)
    if (id && f) terminal.add(id, { x: x - f.left, y: y - f.top })
  }
  const dismiss = useCallback(() => {
    onNotice(null)
  }, [onNotice])
  const openAccount =
    terminal.open && (terminal.open.account ? looks.find((look) => look.id === terminal.open?.account) : everyday)
  const startNew = () => {
    setAdding(true)
  }

  return (
    <div className={'agents-tab' + (shown ? '' : ' away')} aria-hidden={!shown}>
      <section
        className={'term' + (page && openAccount ? ' lit' : '') + (page && tree ? ' has-tree' : '')}
        style={openAccount ? { '--acc': openAccount.hex } : undefined}
        aria-label="Agent terminals"
      >
        {page && tree && (
          <AgentTree
            tree={tree}
            voice={
              shown &&
              !adding &&
              selected &&
              session && (
                <VoiceInput
                  key={selected.id + ':' + session}
                  id={selected.id}
                  session={session}
                  name={selected.label || selected.name}
                />
              )
            }
            names={terminal.names}
            onPick={terminal.select}
            onClose={terminal.close}
            onView={terminal.view}
            onAdd={terminal.add}
            onRename={terminal.rename}
            onMove={terminal.move}
            onDrag={onDrag}
            onNew={startNew}
            adding={adding}
          />
        )}
        {page && (
          <iframe
            ref={frame}
            key={page}
            title="Agent terminals"
            src={page}
            className="plugin-frame"
            allow="clipboard-read; clipboard-write"
          />
        )}
        {drag && <TerminalDropZone box={drag.box} dragging={drag.id} onDrop={onDrop} />}
        {page && !tree && (
          <button
            type="button"
            className="at-new term-new"
            onClick={startNew}
            aria-haspopup="dialog"
            aria-expanded={adding}
          >
            <span className="at-plus" aria-hidden="true">
              +
            </span>
            <span>New session</span>
          </button>
        )}
        {!page && <TerminalOff plugin={plugin} onNew={startNew} />}
        {adding && (
          <NewAgentDialog
            launchOptions={launchOptions}
            onStarted={onNotice}
            onClose={() => {
              setAdding(false)
            }}
          />
        )}
        {notice && <Toast notice={notice} onDismiss={dismiss} />}
        <AccountsButton
          onNotice={onNotice}
          tabs={terminal.agentIds ? tree?.tabs.filter((t) => terminal.agentIds?.includes(t.id)) : undefined}
        />
      </section>
    </div>
  )
}
