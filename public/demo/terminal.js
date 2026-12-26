// The demo's stand-in for the agent terminal plug-in. The real one is a separate server that runs Claude Code in
// pseudo-terminals; this page only types out scripted sessions. It speaks the same plug-in contract
// (../connector.js): the hub sends accounts, theme, select, close, view, add, rename and parent; the page sends its
// tab tree ("tabs"), what it shows ("open") and asks for the hub's Start sheet ("sheet"). The scripts and the tabs a "New agent" starts come from the demo's
// mock API in the parent page (window.parent.acpDemo, same origin).
;(function () {
  'use strict'

  const TICK_MS = 40
  const CHARS_PER_TICK = 3
  const LINE_PAUSE_TICKS = 3

  const grid = document.getElementById('grid')
  const framed = window.parent !== window
  const bridge = framed ? window.parent.acpDemo : undefined
  if (!bridge) {
    document.getElementById('alone').hidden = false
    grid.hidden = true
    return
  }

  /** @type {Map<string, {id: string, name: string, label: string, account: string, parent: string, alive: boolean,
   *  exit: number | null, reviewCard?: number, lines: string[], line: number, char: number, wait: number, unseen: boolean,
   *  el: HTMLElement | null, out: HTMLElement | null}>} */
  const tabs = new Map()
  const start = bridge.terminal()
  let subs = start.subs.slice()
  let view = start.view.slice()
  let min = []
  let active = start.active
  /** @type {Map<string, {colour: string, icon: string | null, label: string}>} */
  let accounts = new Map()

  const add = (t) => {
    tabs.set(t.id, {
      id: t.id,
      name: t.name,
      label: '',
      account: t.account,
      parent: t.parent,
      alive: t.alive,
      exit: t.exit ?? null,
      reviewCard: t.reviewCard,
      lines: t.lines,
      // an ended tab shows its whole output at once; a running one types it out
      line: t.alive ? 0 : t.lines.length,
      char: 0,
      wait: 0,
      unseen: false,
      el: null,
      out: null,
    })
  }
  start.tabs.forEach(add)

  // ---------------------------------------------------------------------------------------------------------------
  // the link to the hub
  // ---------------------------------------------------------------------------------------------------------------

  const send = (type, data) => window.hub && window.hub.send(type, data)

  function report() {
    send('tabs', {
      active,
      view,
      min,
      tabs: [...tabs.values()].map((t) => ({
        id: t.id,
        name: t.label || t.name,
        run: t.name,
        title: t.name,
        label: t.label,
        account: t.account,
        alive: t.alive,
        exit: t.exit,
        parent: t.parent,
        unseen: t.unseen,
      })),
      subs,
    })
    const t = tabs.get(active)
    send('open', t ? { id: t.id, name: t.label || t.name, account: t.account, alive: t.alive } : null)
  }

  const isUnder = (id, maybeParent) => {
    for (let t = tabs.get(id); t && t.parent; t = tabs.get(t.parent)) if (t.parent === maybeParent) return true
    return false
  }

  /** What the hub's list calls each tab (the `names` message): the title bars say the same. */
  let called = {}

  const handlers = {
    accounts(list) {
      accounts = new Map((Array.isArray(list) ? list : []).map((a) => [a.id, a]))
      render()
    },
    theme(t) {
      document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark'
    },
    select({ id }) {
      if (!tabs.has(id)) return
      active = id
      if (view.length && !view.includes(id)) view = []
      min = min.filter((x) => x !== id)
      render()
    },
    close({ id }) {
      const t = tabs.get(id)
      if (!t) return
      tabs.delete(id)
      for (const c of tabs.values()) if (c.parent === id) c.parent = t.parent
      subs = subs.filter((s) => s.parent !== id)
      view = view.filter((x) => x !== id)
      min = min.filter((x) => x !== id)
      if (active === id) active = [...tabs.keys()][0] || null
      render()
    },
    view(v) {
      if (v === 'all') view = [...tabs.values()].filter((t) => t.alive).map((t) => t.id)
      else if (v === 'single') view = []
      else if (Array.isArray(v)) view = v.filter((id) => tabs.has(id))
      render()
    },
    add({ id, x, y }) {
      if (!tabs.has(id)) return
      if (!view.length) view = active && active !== id ? [active] : []
      view = view.filter((v) => v !== id)
      // dropped on a pane: it goes after that pane, else at the end
      const over = typeof x === 'number' && typeof y === 'number' ? document.elementFromPoint(x, y) : null
      const at = over && over.closest('.pane')
      const i = at ? view.indexOf(at.dataset.id) : -1
      view.splice(i < 0 ? view.length : i + 1, 0, id)
      render()
    },
    rename({ id, name }) {
      const t = tabs.get(id)
      if (!t) return
      t.label = typeof name === 'string' ? name.trim() : ''
      render()
    },
    names(v) {
      called = v || {}
      render()
    },
    parent({ id, parent }) {
      const t = tabs.get(id)
      if (!t || id === parent || (parent && (!tabs.has(parent) || isUnder(parent, id)))) return
      t.parent = parent || ''
      render()
    },
  }

  function connect() {
    for (const [type, fn] of Object.entries(handlers)) window.hub.on(type, fn)
    window.hub.ready()
    report()
  }

  const script = document.createElement('script')
  script.src = '../connector.js'
  script.onload = connect
  document.head.appendChild(script)

  bridge.onSpawn((t) => {
    add(t)
    active = t.id
    if (view.length) view.push(t.id)
    render()
  })

  // ---------------------------------------------------------------------------------------------------------------
  // drawing
  // ---------------------------------------------------------------------------------------------------------------

  const hueOf = (t) => (accounts.get(t.account) || accounts.get('') || {}).colour || ''

  function lineClass(text) {
    if (text.startsWith('>')) return 'you'
    if (text.startsWith('  ✓') || text.includes(' passed')) return 'ok'
    if (/^● (Bash|Read|Update|Write|Search)\(/.test(text)) return 'tool'
    if (text.startsWith('VERDICT')) return 'verdict'
    return ''
  }

  function appendLine(t, text) {
    const span = document.createElement('span')
    const cls = lineClass(text)
    if (cls) span.className = cls
    span.textContent = text + '\n'
    t.out.insertBefore(span, t.out.lastChild)
    return span
  }

  function button(label, title, onClick) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.title = title
    b.setAttribute('aria-label', title)
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      onClick()
    })
    return b
  }

  // the hub drafts the review (account, folder, first message); nothing starts until the owner says so there
  function reviewButton(card) {
    const b = button('Review', `Review TASK-${card}…`, () => send('sheet', { card, kind: 'review' }))
    b.className = 'ask'
    return b
  }

  function build(t) {
    const el = document.createElement('section')
    el.className = 'pane'
    el.dataset.id = t.id
    const head = document.createElement('div')
    head.className = 'head'
    const icon = document.createElement('span')
    icon.className = 'dot'
    const name = document.createElement('span')
    name.className = 'name'
    const state = document.createElement('span')
    state.className = 'state'
    head.append(icon, name, state)
    if (t.reviewCard) head.append(reviewButton(t.reviewCard))
    head.append(
      button('_', 'Minimize', () => {
        min = min.includes(t.id) ? min.filter((x) => x !== t.id) : [...min, t.id]
        render()
      }),
      button('⤢', 'Show this one alone', () => {
        active = t.id
        view = []
        render()
      }),
      button('×', 'Close', () => {
        if (!t.alive || window.confirm(`Stop ${t.label || t.name}? (the agent is killed)`)) handlers.close({ id: t.id })
      }),
    )
    const out = document.createElement('pre')
    out.className = 'out'
    out.tabIndex = 0
    const cursor = document.createElement('span')
    cursor.className = 'cursor'
    cursor.hidden = true
    out.append(cursor)
    el.append(head, out)
    el.addEventListener('mousedown', () => {
      if (active !== t.id) {
        active = t.id
        render()
      }
    })
    t.el = el
    t.out = out
    // an ended tab, or one shown again, gets the text typed so far at once
    for (let i = 0; i < Math.min(t.line, t.lines.length); i++) appendLine(t, t.lines[i])
    if (t.char && t.lines[t.line] !== undefined) t.partial = appendLine(t, t.lines[t.line].slice(0, t.char))
    return el
  }

  function paintHead(t) {
    const head = t.el.firstChild
    const [icon, name, state] = head.children
    const acc = accounts.get(t.account) || accounts.get('')
    if (acc && acc.icon && icon.tagName !== 'IMG') {
      const img = document.createElement('img')
      img.alt = ''
      img.src = acc.icon
      head.replaceChild(img, icon)
    }
    const said = called[t.id]
    name.textContent = said ? said.line : t.label || t.name
    head.title = said ? said.hover : name.textContent
    state.textContent = t.alive ? 'running' : `ended, exit ${t.exit ?? 0}`
    state.className = 'state' + (t.alive ? ' run' : '')
    t.el.style.setProperty('--hue', hueOf(t) || 'var(--acc)')
  }

  function shownIds() {
    if (view.length) return view.filter((id) => tabs.has(id))
    return active && tabs.has(active) ? [active] : []
  }

  function render() {
    const ids = shownIds()
    const panes = ids.map((id) => {
      const t = tabs.get(id)
      if (!t.el) build(t)
      paintHead(t)
      t.el.classList.toggle('active', id === active)
      t.el.classList.toggle('min', min.includes(id))
      t.unseen = false
      return t.el
    })
    grid.replaceChildren(...panes)
    grid.style.setProperty('--cols', String(ids.length > 1 ? 2 : 1))
    for (const t of tabs.values()) if (t.out) t.out.scrollTop = t.out.scrollHeight
    report()
  }

  // ---------------------------------------------------------------------------------------------------------------
  // typing the scripts out
  // ---------------------------------------------------------------------------------------------------------------

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function step(t) {
    if (!t.alive || t.line >= t.lines.length) return false
    if (t.wait > 0) {
      t.wait--
      return false
    }
    const text = t.lines[t.line]
    t.char = reduce ? text.length : Math.min(text.length, t.char + CHARS_PER_TICK)
    if (t.out) {
      if (!t.partial) t.partial = appendLine(t, '')
      t.partial.textContent = text.slice(0, t.char) + '\n'
    }
    if (t.char >= text.length) {
      if (t.out && t.partial) {
        const cls = lineClass(text)
        if (cls) t.partial.className = cls
      }
      t.partial = null
      t.line++
      t.char = 0
      t.wait = text === '' ? LINE_PAUSE_TICKS * 2 : LINE_PAUSE_TICKS
    }
    return true
  }

  setInterval(() => {
    let news = false
    for (const t of tabs.values()) {
      if (!step(t)) {
        if (t.out && t.alive && t.line >= t.lines.length) t.out.lastChild.hidden = false
        continue
      }
      const shown = t.el && t.el.isConnected
      if (shown) t.out.scrollTop = t.out.scrollHeight
      else if (!t.unseen) {
        t.unseen = true
        news = true
      }
    }
    if (news) report()
  }, TICK_MS)

  render()
})()
