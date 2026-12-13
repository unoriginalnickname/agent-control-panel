# Agent Control Panel

A control panel for a small fleet of AI coding agents: start agents on board cards, watch their terminals side by side,
see which account has usage left, steer long-running "drivers", and keep a to-do list next to it all.

This repository is the front end of a tool I use every day, rebuilt as a standalone demo. **Everything you see runs in
the browser on invented data**: there is no back end, no accounts and no real agents.

![The Agents tab: four agent terminals side by side](docs/screenshot.png)

![The Backlog tab: a Kanban board with stats](docs/backlog.png)

**Live demo:** coming soon at `demo.adammatthews.se`.

## What it does

- **Agents** – a tree of running agents and their helpers, and a grid of live terminals. "New agent" starts one in a
  chosen folder, with a chosen profile (model and effort) and account.
- **Start sheet** – work on a card, review it, or continue from a handoff: the server drafts the account, the folder and
  a first message you can edit, and says who is on the card already. In the demo, "Review" on a terminal opens it.
- **Drivers** – each long-running driver with its card, state, jobs done and open questions; pause it, let it go on or
  finish it.
- **Backlog** – a board of 200 cards in a frame, with a text filter, and beside it the stats: what is open, blocked or
  waiting for review, a 30-day trend and more, in a side strip that folds away.
- **To-do** – a plain to-do list in parts (Now, Soon, Someday, Done) with add, tick and move, and conflict detection
  when the text changed under you.
- **Accounts** – each account is drawn as a small three.js planet, next to the usage it has left.
- **Plug-ins** – the terminal is a separate page shown in a frame. It talks to the panel through a small message
  contract (`public/connector.js`), so any page can become a tab.

## Stack

React 19 · TypeScript 6 (strict, `noUncheckedIndexedAccess`) · Vite 8 · three.js · Vitest 5 + Testing Library ·
ESLint 9 (typescript-eslint strict type-checked, react-hooks, jsx-a11y) · Prettier · GitHub Actions.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React app<br/>src/app + src/features"] -->|"fetch /api/*"| C["API client<br/>src/api"]
    C -->|demo mode| D["DemoServer<br/>src/demo (in-memory)"]
    UI <-->|postMessage<br/>connector.js| P["Plug-in pages<br/>public/demo/*.html"]
    P -->|window.acpDemo| D
  end
  C -.->|"live mode<br/>VITE_LIVE_API=1"| S[("Real server<br/>(not in this repo)")]
```

- `src/app` – the shell: header, tab bar, hash routing, plug-in frames.
- What many parts of the page need comes by context, not by props: the accounts (`useAccounts()`) and the tabs
  (`useTabs()`). `App` provides both; a test provides accounts with `test/accounts.tsx`.
- `src/features/*` – one folder per feature (agents, backlog, todo, accounts, drivers, sheet, 3d, alerts, theme, …),
  each with its own components, hooks and tests.
- `src/api` – typed API client and the response types. The features call the server through it; the one other `fetch`
  is the page trace (`src/features/trace`), which sends and forgets.
- `src/hooks`, `src/lib` – small shared hooks (polling, focus, stored flags) and helpers (formatting, storage).
- `src/demo` – the mock API. `installDemo()` wraps `window.fetch` and answers same-origin `/api/*` requests from a
  `DemoServer` that holds all state in memory, with 80–260 ms of fake latency.

## Adding a tab

- **A plug-in tab** needs no code here: a page with a manifest (`id`, `name`, `page`, and the messages it `uses` and
  `gives`) that the server lists under `/api/plugins` gets its own tab, framed, and talks through
  `public/connector.js`. The panel sends it only what it uses and accepts only what it gives.
- **A core tab** is one entry in `CORE_TABS` (`src/app/tabs.ts`: id, label, whether it is wide, and its dot and count)
  plus its render in `src/app/App.tsx`, where each tab chooses when it mounts (always, once opened, or only while
  shown) and which data it loads.

## Run it

Needs Node 24.

```sh
npm ci
npm run dev        # the demo at http://localhost:5173
npm run build      # a static site in dist/, works from any path (base './')
npm run preview    # serve dist/
```

## Demo and live builds

One code base gives two builds. The mode decides, at build time, whether the mock API is in the bundle:

|               | Demo (default)                       | Live (`--mode live`, `.env.live`)                  |
| ------------- | ------------------------------------ | -------------------------------------------------- |
| Commands      | `npm run dev`, `npm run build`       | `npm run dev:live`, `npm run build:live`           |
| `/api/*`      | answered in the page by `DemoServer` | sent to the real server                            |
| In the bundle | `src/demo` (a lazy chunk), `demo/`   | neither: the import and `public/demo` are left out |

A real server serves the live `dist/` and answers `/api/*` on the same origin. For `npm run dev:live`, put the
server's address in `.env.live.local` (not committed), which can also set the page title:

```sh
API_TARGET=https://your-server.example
VITE_TITLE=My panel
```

The private control panel this demo comes from uses this repository as its front end (a Git submodule) and builds it
with `npm run build:live`, so the demo and the real panel run the same code.

## Test

```sh
npm test           # about 270 tests (Vitest + jsdom)
npm run coverage   # with coverage
npm run check      # typecheck, lint, format check, tests, build (CI also builds live)
```

Tests cover the API client, hooks, the features through Testing Library (roles and labels, not CSS selectors), the
plug-in message contract, and the demo server's routes and data invariants.

## What is mocked, and why

The real panel talks to a local server that runs agents in terminals, reads a Git-backed board and reads account usage.
None of that can be public, so the demo replaces it:

| Real                        | In the demo                                                          |
| --------------------------- | -------------------------------------------------------------------- |
| Local API server            | `DemoServer`, an in-memory implementation of every route the UI uses |
| Agent terminals             | `public/demo/terminal.html`, which types scripted agent sessions     |
| Board of real project cards | 200 invented cards for an invented recipe app, from a seeded random  |
| Claude accounts and usage   | Three made-up accounts with invented usage                           |
| Starting an agent           | Adds a scripted terminal tab; nothing runs                           |

The data is generated from a fixed seed, so every visit looks the same, and dates are relative to today, so it never
looks stale. Changes (new to-dos, started agents) live until you reload.

## Deploy

The build is a static site. `wrangler.jsonc` deploys `dist/` to Cloudflare as static assets:

```sh
CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… npm run deploy
```

## Licence

[MIT](LICENSE)
