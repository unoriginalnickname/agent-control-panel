// The demo's stand-in for the board the real hub frames on its Backlog tab (Backlog.md's own web page, served by
// Backlog.md). Here the cards come from the demo's mock API in the parent page (window.parent.acpDemo, same origin).
;(function () {
  'use strict'

  const COLUMNS = ['To Do', 'In Progress', 'Blocked', 'On Hold', 'Done']
  /** Done has most of the cards; it shows the newest few. */
  const DONE_SHOWN = 30

  const bridge = window.parent !== window ? window.parent.acpDemo : undefined
  const cols = document.getElementById('cols')
  const find = document.getElementById('find')
  const count = document.getElementById('count')
  if (!bridge) {
    document.getElementById('alone').hidden = false
    cols.hidden = true
    return
  }
  const cards = bridge.board()

  // follow the panel's theme (its <html data-theme>)
  const root = window.parent.document.documentElement
  const theme = () => {
    document.documentElement.dataset.theme = root.dataset.theme === 'light' ? 'light' : 'dark'
  }
  new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  theme()

  function cardEl(c) {
    const li = document.createElement('li')
    li.className = 'card'
    const id = document.createElement('div')
    id.className = 'id'
    id.textContent = `TASK-${c.n}`
    const t = document.createElement('div')
    t.className = 't'
    t.textContent = c.title
    const tags = [c.label]
    li.append(id, t)
    for (const label of tags) {
      const s = document.createElement('span')
      s.className = 'tag'
      s.textContent = label
      li.append(s)
    }
    if (c.waiting) {
      const s = document.createElement('span')
      s.className = 'tag review'
      s.textContent = 'awaiting review'
      li.append(s)
    }
    return li
  }

  function render() {
    const q = find.value.trim().toLowerCase()
    const shown = cards.filter((c) => !q || `task-${c.n} ${c.title} ${c.label}`.toLowerCase().includes(q))
    count.textContent = `${shown.length} of ${cards.length} cards`
    cols.replaceChildren(
      ...COLUMNS.map((status) => {
        const all = shown.filter((c) => c.status === status).sort((a, b) => b.n - a.n)
        const list = status === 'Done' ? all.slice(0, DONE_SHOWN) : all
        const col = document.createElement('section')
        col.className = 'col'
        col.setAttribute('aria-label', status)
        const h = document.createElement('h2')
        const name = document.createElement('span')
        name.textContent = status
        const n = document.createElement('span')
        n.textContent = String(all.length)
        h.append(name, n)
        const ol = document.createElement('ol')
        ol.append(...list.map(cardEl))
        if (all.length > list.length) {
          const more = document.createElement('li')
          more.className = 'more'
          more.textContent = `${all.length - list.length} older cards`
          ol.append(more)
        }
        col.append(h, ol)
        return col
      }),
    )
  }

  find.addEventListener('input', render)
  render()
})()
