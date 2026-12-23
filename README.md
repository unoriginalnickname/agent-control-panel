# Agent Control Panel

A web page for running several AI coding agents side by side: give each one a task from a board, watch their terminals,
see which account still has usage left, and keep a to-do list next to it all.

A typical round: an agent finishes a task, you press "Review" on its terminal, the panel suggests an account and a first
message, and a second agent checks the work while the others carry on.

Run it locally with [two commands](#quick-start).

![The Agents tab: the list of agents on the left, four terminals in a grid](docs/screenshot.png)

_The Agents tab in the demo: every agent and terminal session here is scripted._

## Highlights

- **No back end needed.** The demo answers the panel's `/api/*` requests itself, in the browser, with invented data.
- **One code base, two builds.** The demo, and a [live build](#demo-and-live-builds) for a real server that contains no
  mock code.
- **Tabs can be separate pages.** A [plug-in](#adding-a-tab) is a manifest and a web page, and they exchange only the
  message types the manifest lists.
- **Checked on every push.** [CI](.github/workflows/ci.yml) runs the type check, lint, format check, tests with coverage
  and both builds.

## Quick start

You need [Node.js](https://nodejs.org) 24 or later (`node -v` shows yours).

```sh
npm ci
npm run dev        # then open http://localhost:5173
```

Then try this:

1. The page opens on **Agents**. Press **Review** at the top of the `TASK-49` terminal.
2. A form opens with an account, a folder and a first message filled in. Press **Start agent**, and a new scripted agent,
   "Review TASK-49", joins the list.
3. Look at the **Backlog**, **To-do** and **Example plug-in** tabs. Accounts are further down the Agents tab.

## What it does

A **card** is one task on the board, such as `TASK-49`.

- **Agents:** a tree of running agents and the helper agents they start, and a grid of their terminals. "New agent"
  starts one in a chosen folder, with a chosen account and profile (which model, and how much effort it spends).
- **Start sheet:** the form that opens over the page to start an agent on a card, review a card, or continue from a
  handoff (a note one agent leaves for the next; the demo data has none). The server (in the demo, `DemoServer`) drafts
  the account, the folder and a first message that you can edit, and says who is on the card already.
- **Drivers** (off by default): a driver is a long-running agent job that works through one card as a series of smaller
  jobs. Each shows its progress and any question it has for you; pause it, let it go on or finish it. The page shows them
  when the server's `/api/state` has a `drivers` list; to see them in the demo, put `VITE_DEMO_DRIVERS=1` in `.env.local`.

  ![The Drivers panel: one driver asking a question, one paused](docs/drivers.png)

  _A driver waiting for an answer, and a paused one._

- **Accounts:** the usage each account has left, and which one is recommended. Each account has its own "planet", a small
  coloured 3D icon (drawn with the three.js graphics library) that marks its agents too. The header's **Warn under**
  setting (20% to start) marks accounts that are running low.

  ![The Accounts panel: three accounts with usage bars](docs/accounts.png)

  _Three invented accounts with their 5-hour and weekly usage._

- **Backlog:** a Kanban board of 200 invented cards with a text filter, and a side panel of stats (open, blocked,
  awaiting review, a 30-day trend and more) that folds away. The board is its own page,
  [`public/demo/board.html`](public/demo/board.html), shown in an iframe.

  ![The Backlog tab: stats on the left, a board with five columns](docs/backlog.png)

  _The stats panel and the board._

- **To-do:** a plain list in four parts (Now, Soon, Someday, Done) with add, tick and move. If the list changed since the
  page read it, the change is refused and the list reloads, so nothing is overwritten.

  ![The To-do tab: four lists side by side](docs/todo.png)

  _The four parts of the list._

- **Plug-ins:** separate web pages shown inside the panel. The terminals are one
  ([`public/demo/terminal.html`](public/demo/terminal.html)), and the Example plug-in tab is another
  ([`public/demo/example-plugin/`](public/demo/example-plugin/)).

## What is mocked, and why

A [live build](#demo-and-live-builds) talks to a server that runs real agents and reads a real board and real account
usage. That server is not in this repository, so the demo stands in for it:

| With a server               | In the demo                                                                  |
| --------------------------- | ---------------------------------------------------------------------------- |
| The API server              | [`DemoServer`](src/demo/server.ts), which keeps everything in memory         |
| Agent terminals             | [`public/demo/terminal.html`](public/demo/terminal.html) types scripted text |
| A board of project cards    | 200 invented cards for an invented recipe app, from a seeded random          |
| Accounts and their usage    | Three made-up accounts with invented usage                                   |
| Starting an agent           | Adds a scripted terminal tab; nothing runs                                   |
| Plug-ins the server reports | The terminals and the [example plug-in](public/demo/example-plugin/)         |

The data is generated from a fixed seed, so every visit looks the same, and dates are relative to today, so it never
looks stale. Changes (new to-dos, started agents) last until you reload.

## Notable decisions

- **The demo mocks at `fetch`, not in the features.** [`installDemo()`](src/demo/install.ts) wraps `window.fetch`, so the
  features run the same code against the demo and against a real server. [`src/main.tsx`](src/main.tsx) loads it only in
  the demo build, and [`vite.config.ts`](vite.config.ts) leaves the demo's pages out of the live one.
- **Plug-ins talk over `postMessage`, under a declared contract.** The panel's half
  ([`usePluginLink`](src/features/plugins/usePluginLink.ts)) accepts a message only from that plug-in's own frame and
  origin, and passes on only the types its manifest lists. The page's half is one script,
  [`public/connector.js`](public/connector.js).
- **The Backlog tab frames another program's page,** [Backlog.md](https://backlog.md), which may ask the panel for one
  thing: the Start sheet of a card. The button for that on an open card is [`public/board-start.js`](public/board-start.js), which a real
  server adds to the board's page. The demo's stand-in board does not have it.
- **Accounts and tabs come by React context, not props,** because many parts of the page need them:
  [`AccountsContext.ts`](src/features/accounts/AccountsContext.ts), [`TabsContext.ts`](src/app/TabsContext.ts).
- **Each tab chooses when it is mounted** ([`App.tsx`](src/app/App.tsx)): Agents always, so its terminals are not
  reloaded when you look elsewhere; Backlog and plug-in tabs once opened; To-do only while shown.

## For developers

### Stack

The app is plain React and TypeScript; three.js draws the 3D parts. The rest is tooling: Vite (build), Vitest and Testing
Library (tests), ESLint and Prettier (lint and format), GitHub Actions (CI). TypeScript is strict with
`noUncheckedIndexedAccess`, so a lookup that may find nothing has to be handled where it is read. Versions are in
[`package.json`](package.json).

### Architecture

Three layers: the React app draws the page, a small API client is its only way to ask for data, and behind the client is
either `DemoServer` (in the browser) or a real server. To read the code, start with [`src/main.tsx`](src/main.tsx), then
[`src/app/App.tsx`](src/app/App.tsx).

```mermaid
flowchart LR
  subgraph Browser
    UI["React app<br/>src/app + src/features"] -->|"fetch /api/*"| C["API client<br/>src/api"]
    C -->|demo mode| D["DemoServer<br/>src/demo (in memory)"]
    UI <-->|"postMessage<br/>connector.js"| P["Plug-in pages<br/>terminals, example"]
    P -.->|"window.acpDemo<br/>(terminals)"| D
    B["Board page<br/>board.html"] -.->|window.acpDemo| D
  end
  C -.->|"live mode<br/>VITE_LIVE_API=1"| S[("Real server<br/>(not in this repo)")]
```

- `src/app`: the shell (header, tab bar, addresses like `#backlog`, plug-in frames).
- `src/features/*`: one folder per feature (agents, backlog, todo, accounts, drivers, sheet, 3d, theme, …), each
  with its own components, hooks and tests.
- `src/api`: the typed API client and the response types. The one other `fetch` is the page trace
  (`src/features/trace`), which sends and does not wait for an answer.
- `src/hooks`, `src/lib`: small shared hooks (polling, focus, stored flags) and helpers (formatting, storage).
- `src/demo`: the mock API, with 80–260 ms of pretend delay so loading states show.

### Adding a tab

**A plug-in tab** is a web page plus a manifest that the server lists under `/api/plugins`. This is the whole manifest of
the example, [`plugin.json`](public/demo/example-plugin/plugin.json):

```json
{
  "id": "example",
  "name": "Example plug-in",
  "page": "index.html",
  "uses": ["theme", "accounts"],
  "gives": ["sheet", "tab"]
}
```

`uses` lists what the panel sends the page, and `gives` what the page may ask of the panel. The page loads
`connector.js`, listens, and says it is ready ([`plugin.js`](public/demo/example-plugin/plugin.js)):

```js
hub.on('theme', (theme) => {
  document.documentElement.dataset.theme = theme
})
hub.send('tab', 'agents') // on a button press: show the Agents tab
hub.ready()
```

With a real server, the panel needs no change. The demo has no server to look for folders, so a new folder is also added
to `PLUGIN_FOLDERS` in [`src/demo/install.ts`](src/demo/install.ts). All the message types are listed at the top of
[`public/connector.js`](public/connector.js).

**A built-in tab** is one entry in `CORE_TABS` ([`src/app/tabs.ts`](src/app/tabs.ts): id, label, width, and its dot and
count) plus its render in [`src/app/App.tsx`](src/app/App.tsx), where you choose when it mounts and which data it loads.

### Demo and live builds

The mode decides, at build time, whether the mock API is in the build:

|                 | Demo (default)                       | Live (`--mode live`, `.env.live`)                |
| --------------- | ------------------------------------ | ------------------------------------------------ |
| Commands        | `npm run dev`, `npm run build`       | `npm run dev:live`, `npm run build:live`         |
| `/api/*`        | answered in the page by `DemoServer` | sent to the real server                          |
| Mock code built | `src/demo` and `public/demo`         | none: the import and `public/demo` are taken out |

`npm run build` writes a static site to `dist/` that works from any path, and `npm run preview` serves it.

You can skip this unless you have a server of your own. It serves the live `dist/` and answers `/api/*` on the same
origin. For `npm run dev:live`, put its address in `.env.live.local` (not committed), which can also set the name in the
header and page title:

```sh
API_TARGET=https://your-server.example
VITE_TITLE=My panel
```

### Test

```sh
npm test           # Vitest + jsdom
npm run coverage   # with coverage
npm run check      # type check, lint, format check, tests, build
```

Tests cover the API client, hooks, the features through Testing Library (roles and labels, not CSS selectors), the
plug-in message contract, and the demo server's routes and data.

### Deploy (optional)

Only needed to host the demo; nothing above depends on it. [`wrangler.jsonc`](wrangler.jsonc) deploys `dist/` to
Cloudflare as static files:

```sh
CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… npm run deploy
```

## Licence

[MIT](LICENSE)
