// "Start agent" on an open card of a Backlog.md board (https://backlog.md) that the hub shows on its Backlog tab.
//
// Backlog.md has no place for a button of ours, so the hub's server hands its page on with this file added. What it knows
// of that page is in one place, card(): the address names the open card (/board/DEV-15/..., /tasks/DEV-15/...), and the
// card is a dialog whose heading begins with that id and that has an Edit button (not while it is being edited). A page
// that looks otherwise gets no button and works as before.
//
// A press asks the hub for its Start sheet, by the plug-in contract (connector.js): `sheet` {card}. Nothing starts here.
;(function () {
  'use strict'
  if (window.parent === window || !document.currentScript) return
  // the page that frames this one (the referrer: for a browser without ancestorOrigins)
  const framer = location.ancestorOrigins?.[0] || document.referrer
  if (!framer) return
  const connector = new URL(framer).origin + new URL('connector.js', document.currentScript.src).pathname

  /** The card that is open to read: its id and its Close button; null when there is none. */
  function card() {
    const id = /^\/(?:board|tasks)\/([A-Za-z]+-\d+)(?:\/|$)/.exec(location.pathname)?.[1]
    if (!id) return null
    for (const box of document.querySelectorAll('[role="dialog"]')) {
      const heading = box.querySelector('h2')
      const close = box.querySelector('button[aria-label="Close modal"]')
      const reading = box.querySelector('button[title="Edit"]')
      if (close && reading && heading && heading.textContent.trim().split(/\s/)[0].toUpperCase() === id.toUpperCase()) {
        return { id, close }
      }
    }
    return null
  }

  function ask(id) {
    const send = () => window.hub.send('sheet', { card: id })
    if (window.hub) return send()
    // loaded at the first press only: Backlog.md compares its page's scripts with the server's when it opens
    const s = document.createElement('script')
    s.src = connector
    s.onload = send
    document.head.appendChild(s)
  }

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'hub-start'
  button.textContent = 'Start agent'
  button.title = 'Opens the Start sheet for this card; nothing starts yet'
  button.addEventListener('click', () => {
    const open = card()
    if (open) ask(open.id)
  })
  const style = document.createElement('style')
  // the colours are those of Backlog.md's own Edit button, light and dark
  style.textContent = `
    .hub-start { padding: 8px 14px; border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
      border-radius: 8px; background: none; color: oklch(37.3% 0.034 259.733); font: inherit; font-size: 14px; line-height: 20px;
      font-weight: 500; white-space: nowrap; cursor: pointer; opacity: 0.8; transition: opacity 0.2s; }
    .dark .hub-start { color: oklch(87.2% 0.01 258.338); }
    .hub-start:hover, .hub-start:focus-visible { opacity: 1; }
    .hub-start:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }`
  document.head.appendChild(style)

  /** The button stands before the card's Close; the board draws its cards itself, so this is looked at after each change. */
  function place() {
    const open = card()
    if (!open) button.remove()
    else if (button.nextSibling !== open.close) open.close.before(button)
  }
  new MutationObserver(place).observe(document.body, { childList: true, subtree: true, characterData: true })
  place()
})()
