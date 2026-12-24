import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Notice } from '../lib/notice'
import type { Backlog, HubState, LaunchOptions, PluginsAnswer, SheetRequest, TestsAnswer, TodoList } from '../api/types'
import { useApi } from '../hooks/useApi'
import { useNow } from '../hooks/useNow'
import { AccountsContext } from '../features/accounts/AccountsContext'
import { useAccountsValue } from '../features/accounts/useAccountsValue'
import { savedWarnUnder, saveWarnUnder } from '../features/accounts/warnUnder'
import { AgentsTab } from '../features/agents/AgentsTab'
import { BacklogTab } from '../features/backlog/BacklogTab'
import { parseSheet } from '../features/plugins/messages'
import type { LinkHandlers } from '../features/plugins/usePluginLink'
import { draftUrl } from '../features/sheet/sheetText'
import { StartSheet } from '../features/sheet/StartSheet'
import { Sky } from '../features/sky/Sky'
import { StatsTab } from '../features/stats/StatsTab'
import { TestsNotice } from '../features/tests/TestsNotice'
import { TestsTab } from '../features/tests/TestsTab'
import { applyTheme, savedTheme, type ThemeName } from '../features/theme/themes'
import { TodoTab } from '../features/todo/TodoTab'
import { Header } from './Header'
import { PluginFrame } from './PluginFrame'
import { isWide, tabList, tabOf } from './tabs'
import { TabsContext } from './TabsContext'
import { useCosts } from './useCosts'
import { useHeadHeight } from './useHeadHeight'
import { usePlanetAccounts } from './usePlanetAccounts'
import { useTabRoute } from './useTabRoute'

/**
 * The hub page: the core tabs (tabs.ts), then one tab per other plug-in. Nothing sits above a tab's work but the
 * header.
 * Everything comes from the /api routes (the hub server in live mode, src/demo in the demo). Plug-ins talk to the page through usePluginLink and
 * public/connector.js; the one with "place": "agents" is the Agents tab's workspace (the terminal), the others get
 * their own tab.
 */
export function App() {
  const now = useNow(30000)
  const { tab, opened, pick } = useTabRoute()
  const state = useApi<HubState>('/api/state', 15000)
  const plugins = useApi<PluginsAnswer>('/api/plugins', 4000)
  const launch = useApi<LaunchOptions>('/api/launch', 30000, tab === 'agents')
  const backlog = useApi<Backlog>('/api/backlog', 60000, opened.has('backlog'))
  const todo = useApi<TodoList>('/api/todo', 30000, opened.has('todo'))
  // always: the tab's count and the notice need it on every tab
  const tests = useApi<TestsAnswer>('/api/tests', 4000)
  const costs = useCosts()
  const [theme, setTheme] = useState<ThemeName>(savedTheme)
  const [warnUnder, setWarnUnder] = useState(savedWarnUnder)
  const [sheet, setSheet] = useState<SheetRequest | null>(null)
  const [sky, setSky] = useState(false)
  // the test run picked by hand; null = the newest one with a page
  const [testRun, setTestRun] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const headRef = useHeadHeight<HTMLElement>()

  const hubState = state.data
  // a server that runs no drivers names none in its state; then nothing of them is shown or asked for
  const hasDrivers = Boolean(hubState?.drivers)
  const allPlugins = plugins.data?.plugins ?? []
  const terminalPlugin = allPlugins.find((p) => p.place === 'agents')
  const tabPlugins = allPlugins.filter((p) => p !== terminalPlugin)
  const accounts = useAccountsValue(hubState, now, costs, state.reload, warnUnder)
  const planetAccounts = usePlanetAccounts(accounts.looks, accounts.everyday, warnUnder)

  const testRuns = tests.data?.runs ?? []
  const tabs = tabList(hubState, terminalPlugin, tabPlugins, testRuns)
  // an unknown #tab (a typo, a plug-in that is gone) would show an empty page: once the plug-ins are known, go to Agents
  const unknownTab = Boolean(plugins.data) && !tabs.some((t) => t.id === tab)
  useEffect(() => {
    if (unknownTab) pick('agents')
  }, [unknownTab, pick])

  const openSky = useCallback(() => {
    setSky(true)
  }, [])
  const closeSky = useCallback(() => {
    setSky(false)
  }, [])
  const closeSheet = useCallback(() => {
    setSheet(null)
  }, [])
  const reloadState = state.reload
  const started = useCallback(
    (n: Notice) => {
      setNotice(n)
      void reloadState()
      pick('agents')
    },
    [reloadState, pick],
  )
  const changeTheme = useCallback((t: ThemeName) => {
    applyTheme(t)
    setTheme(t)
  }, [])
  const changeWarnUnder = useCallback((percent: number) => {
    saveWarnUnder(percent)
    setWarnUnder(percent)
  }, [])
  // what every plug-in page may ask of the hub
  const handlers = useMemo<LinkHandlers>(
    () => ({
      sheet: (d) => {
        const r = parseSheet(d)
        if (r) setSheet(r)
      },
      tab: (id) => {
        if (typeof id === 'string') pick(tabOf(id))
      },
    }),
    [pick],
  )
  const values = useMemo(() => ({ accounts: planetAccounts, theme }), [planetAccounts, theme])

  // made anew on every render, like the list in it: its only readers are the header's children
  const tabsValue = { tabs, tab, pick }

  return (
    <AccountsContext value={accounts}>
      <TabsContext value={tabsValue}>
        <div className="hub">
          <Header
            headRef={headRef}
            offline={Boolean(state.error)}
            theme={theme}
            onTheme={changeTheme}
            warnUnder={warnUnder}
            onWarnUnder={changeWarnUnder}
            onSky={openSky}
          />
          <main className={isWide(tab) ? 'wide' : ''}>
            <AgentsTab
              shown={tab === 'agents'}
              drivers={hasDrivers}
              launchOptions={launch.data}
              plugin={terminalPlugin}
              linkValues={values}
              linkHandlers={handlers}
              notice={notice}
              onNotice={setNotice}
            />
            {opened.has('backlog') && (
              <BacklogTab
                shown={tab === 'backlog'}
                data={backlog.data}
                state={hubState}
                dark={theme === 'dark'}
                linkHandlers={handlers}
              />
            )}
            {tab === 'todo' && <TodoTab data={todo.data} onChange={todo.set} reload={todo.reload} />}
            {opened.has('tests') && (
              <TestsTab
                shown={tab === 'tests'}
                runs={tests.data?.runs ?? null}
                error={tests.error}
                now={now}
                picked={testRun}
                onPick={setTestRun}
              />
            )}
            {opened.has('stats') && <StatsTab shown={tab === 'stats'} />}
            {tabPlugins
              .filter((p) => opened.has(p.id))
              .map((p) => (
                <PluginFrame key={p.id} plugin={p} shown={tab === p.id} values={values} handlers={handlers} />
              ))}
          </main>
          <TestsNotice
            runs={testRuns}
            open={tab === 'tests'}
            onShow={() => {
              setTestRun(null)
              pick('tests')
            }}
          />
          {sky && <Sky onClose={closeSky} />}
          {/* a sheet of its own per request: what was typed for one card is never kept for the next */}
          {sheet && (
            <StartSheet
              key={draftUrl(sheet)}
              request={sheet}
              now={now}
              drivers={hasDrivers}
              onClose={closeSheet}
              onStarted={started}
            />
          )}
        </div>
      </TabsContext>
    </AccountsContext>
  )
}
