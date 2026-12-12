import { DRAG_PREFIX } from './tree/AgentTree'

/** Where the terminal's frame is, relative to its section (px). */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** The tab id a drop carries (`agent-tab:<id>`), else the row being dragged. */
export function droppedTab(data: string, dragging: string): string {
  return data.startsWith(DRAG_PREFIX) ? data.slice(DRAG_PREFIX.length) || dragging : dragging
}

/**
 * The terminal is another origin's page, so a drop into its frame never reaches the hub: while a row is dragged, a
 * clear drop zone lies over the frame; the drop says where, the terminal picks the cell and side.
 */
export function TerminalDropZone({
  box,
  dragging,
  onDrop,
}: {
  box: Box
  dragging: string
  /** The tab dropped, and where (client coordinates). */
  onDrop: (id: string, clientX: number, clientY: number) => void
}) {
  return (
    <div
      className="term-drop"
      style={{ ...box }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(e) => {
        e.preventDefault()
        onDrop(droppedTab(e.dataTransfer.getData('text/plain'), dragging), e.clientX, e.clientY)
      }}
      onDragLeave={(e) => {
        const to = e.relatedTarget
        if (!(to instanceof Node && e.currentTarget.contains(to))) e.currentTarget.classList.remove('over')
      }}
      onDragEnter={(e) => {
        e.currentTarget.classList.add('over')
      }}
    >
      <span>Drop to show it here</span>
    </div>
  )
}
