/** What a dragged agent row carries: written by the list, read by the drop zone over the terminal. */
const PREFIX = 'agent-tab:'

export const dragData = (tabId: string): string => PREFIX + tabId

/** The tab a drop carries, else the row being dragged. */
export function droppedTab(data: string, dragging: string): string {
  return data.startsWith(PREFIX) ? data.slice(PREFIX.length) || dragging : dragging
}
