// The page half of a plug-in: listen for what the manifest "uses", send what it "gives", then say ready.
;(function () {
  const hub = window.hub
  if (window.parent === window) {
    document.getElementById('alone').hidden = false
    return
  }

  hub.on('theme', (theme) => {
    document.documentElement.dataset.theme = theme
  })

  hub.on('accounts', (accounts) => {
    // id '' is the everyday login, a second view of one of the accounts
    const rows = accounts
      .filter((account) => account.id)
      .map((account) => {
        const row = document.createElement('li')
        if (account.icon) {
          const icon = document.createElement('img')
          icon.src = account.icon
          icon.alt = ''
          row.append(icon)
        }
        const status = document.createElement('span')
        status.textContent = account.status
        row.append(account.label, status)
        return row
      })
    document.getElementById('accounts').replaceChildren(...rows)
  })

  document.getElementById('start').addEventListener('click', () => hub.send('sheet', { card: 200, kind: 'work' }))
  document.getElementById('agents').addEventListener('click', () => hub.send('tab', 'agents'))

  hub.ready()
})()
