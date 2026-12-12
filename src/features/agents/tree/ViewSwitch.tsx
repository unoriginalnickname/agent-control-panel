/**
 * The terminals in view: All = every running one side by side, Single = the open one. A row dragged onto the
 * terminal (or its + button) adds it; the cell's × in the terminal takes it out again.
 */
export function ViewSwitch({
  grid,
  allIn,
  inView,
  onView,
}: {
  grid: boolean
  allIn: boolean
  inView: number
  onView: (v: 'all' | 'single') => void
}) {
  return (
    <div className="at-views" role="group" aria-label="Terminals in view">
      <button
        type="button"
        className={'at-view' + (grid && allIn ? ' on' : '')}
        aria-pressed={grid && allIn}
        disabled={grid && allIn}
        onClick={() => {
          onView('all')
        }}
        title="Every running agent side by side"
      >
        All
      </button>
      <button
        type="button"
        className={'at-view' + (!grid ? ' on' : '')}
        aria-pressed={!grid}
        disabled={!grid}
        onClick={() => {
          onView('single')
        }}
        title="Only the open agent"
      >
        Single
      </button>
      <span className="sub at-views-hint">{grid ? `${inView} in view` : 'drag one onto the terminal'}</span>
    </div>
  )
}
