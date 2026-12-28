// The hub connector (the plug-in contract). A plug-in page shown in the hub's frame loads this file from
// the hub itself, so it never needs to know the hub's port:
//
//   if (window.parent !== window && document.referrer) {
//     const s = document.createElement('script')
//     s.src = new URL(document.referrer).origin + '/connector.js'
//     s.onload = () => { hub.on('accounts', ...); hub.ready() }
//     document.head.appendChild(s)
//   }
//
// window.hub:
//   hub.on(type, fn)     fn(data) for each message the hub sends (and at once for the last one already sent)
//   hub.send(type, data) a message to the hub
//   hub.ready()          tells the hub the page listens; the hub then sends everything the plug-in "uses". Said again
//                        every 300 ms until the hub answers (the page may load before the hub listens to its frame).
//                        Once is enough: the "uses" and "gives" lists may change later without a new one. A page with
//                        something in "uses" has to call it: one not ready 30 s after it loaded is reloaded
//
// What the hub sends (the manifest's "uses" picks which):
//   accounts  [{id, tag, label, colour, status, icon}]   the account slots, plus id '' = the everyday login (an agent's tab shows its account by id);
//                                          icon = a still picture (data: URL) of the account's icon
//   theme     'dark' | 'light'
//   shown     true | false                 whether the plug-in is on screen now
//   tablist   'hub'                        the hub draws the page's tab list itself: hide your own
//   select    {id}                         show this tab (the owner clicked its row in the hub's list)
//   close     {id}                         close this tab (the hub already asked the owner when it still runs)
//   view      'all' | 'single' | [ids]    the grid: every running tab, one, or these tabs side by side
//   add       {id, at?, after?}          put this tab in the grid (before / after tab 'at', else at the end)
//   rename    {id, name}                 the owner's own name for the tab ('' = the automatic name again)
//   parent    {id, parent}                 a row moved under another ('' = top level): the page tells its server
//   names     {id: {name, line, hover}}    what the hub's list calls each tab: in short, on one line (a title bar), whole
//   ping                                   the hub asks whether the page still lives: this file answers 'pong' by itself,
//                                          with its mark (which process it is), JS heap, DOM size, window size, visibility, long tasks and window.hubStats() (for the hub's trace)
//                                          (a page that answered once and then goes silent for 30 s is reloaded)
// What a page may send (the manifest's "gives" lists which; the hub ignores the rest):
//   sheet     {card?, kind?, handoff?}     open the hub's Start agent sheet
//   tab       '<tab id>'                   show one of the hub's tabs
//   open      {id, name, account, alive}   what the page shows now (the terminal: its open tab)
//   tabs      {active, view: [ids in the grid, [] = single], tabs: [{id, name, run, title, label, account, alive,
//              exit, parent, unseen, role? (current holder only)}],
//              subs: [{id, parent, type, description, state}]}   the tab tree for the hub to draw (with "tablist")
//
// Only the hub that served this file is listened to and written to (its origin), and only from the parent window.
;(function () {
  if (window.hub) return
  const me = document.currentScript && document.currentScript.src
  const origin = me ? new URL(me).origin : ''
  const fns = {},
    last = {}
  let heard = false,
    again = null
  // tasks over 50 ms since the page loaded, and their time together
  let long = 0,
    longMs = 0
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        long++
        longMs += e.duration
      }
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    /* no long task timing in this browser */
  }
  // The page's mark: two buffers of random sizes (in pages of 4096 bytes), never touched, so they cost address space and
  // no RAM. A page cannot learn its own process id; the hub's server finds the process by these two sizes instead, and
  // watches its memory.
  let mark = '',
    marks = []
  try {
    const pages = [0, 1].map(() => 1500 + Math.floor(Math.random() * 2000))
    marks = pages.map((n) => new ArrayBuffer(n * 4096))
    mark = pages.join('+')
  } catch {
    /* no memory for it: the pong says an empty mark */
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== origin) return
    const m = e.data
    if (!m || m.hub !== 1 || typeof m.type !== 'string') return
    heard = true
    if (again) {
      clearInterval(again)
      again = null
    }
    // the hub's watchdog: answered here, never passed on (a page that stops answering is reloaded by the hub)
    // the pong says how the page is, for the hub's trace
    if (m.type === 'ping') {
      const heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1
      // the page's own figures, if it has any (window.hubStats(): a flat object)
      let own = {}
      try {
        own = window.hubStats ? window.hubStats() : {}
      } catch (err) {
        own = { stats: String(err).slice(0, 40) }
      }
      send('pong', {
        mark: marks.length ? mark : '', // first: the trace cuts long values at the end
        heap,
        dom: document.getElementsByTagName('*').length,
        size: `${innerWidth}x${innerHeight}`,
        vis: document.visibilityState,
        long: `${long}/${Math.round(longMs)}ms`,
        ...own,
      })
      return
    }
    last[m.type] = m.data
    for (const fn of fns[m.type] || []) {
      try {
        fn(m.data)
      } catch (err) {
        console.error(err)
      }
    }
  })
  const send = (type, data) => {
    if (origin) window.parent.postMessage({ hub: 1, type, data }, origin)
  }
  // errors and goodbyes of this page, for the hub's trace (at most 20 errors, so a loop cannot flood it)
  let errors = 0
  const trace = (ev, msg) => send('trace', { ev, msg: String(msg).slice(0, 140) })
  window.addEventListener('error', (e) => {
    if (++errors <= 20) trace('error', e.message)
  })
  window.addEventListener('unhandledrejection', (e) => {
    if (++errors <= 20) trace('rejection', e.reason)
  })
  window.addEventListener('pagehide', () => trace('pagehide', ''))
  window.hub = {
    framed: true,
    origin,
    on(type, fn) {
      ;(fns[type] = fns[type] || []).push(fn)
      if (type in last) fn(last[type])
    },
    send,
    ready() {
      send('ready')
      if (heard || again) return
      let n = 0
      again = setInterval(() => {
        if (heard || ++n > 100) {
          clearInterval(again)
          again = null
        } else send('ready')
      }, 300)
    },
  }
})()
