import type { DemoSub, DemoTab, DemoTerminal } from '../bridge'
import type { Area, DemoCard } from './backlog'

/** What an agent finds and changes, per area of the invented product. */
const WORK: Record<Area, { file: string; found: [string, string]; tests: [string, string] }> = {
  AUTH: {
    file: 'src/auth/token.ts',
    found: [
      'The token clock starts when the mail is queued, and the',
      'queue can hold a mail for 15 minutes under load.',
    ],
    tests: ['the link works after a 14 minute queue delay', 'an expired link offers a new one'],
  },
  SEARCH: {
    file: 'src/search/rank.ts',
    found: [
      'Exact title matches score lower than tag matches because',
      'the title weight is applied before normalising.',
    ],
    tests: ['an exact title match ranks first', 'ties keep the newest recipe first'],
  },
  LIST: {
    file: 'src/lists/sync.ts',
    found: ['Two phones editing at once both win: the merge keeps', 'the last write per list, not per item.'],
    tests: ['two edits to one list both survive', 'a removed item stays removed after a sync'],
  },
  PLAN: {
    file: 'src/planner/week.ts',
    found: ['The week starts on Sunday in one place and Monday in', 'another, so meals jump a day near midnight.'],
    tests: ['the week starts on the locale first day', 'a meal at 23:30 stays on its day'],
  },
  API: {
    file: 'src/api/recipes.ts',
    found: ['The list endpoint loads every ingredient for every recipe;', 'the page needs only names and counts.'],
    tests: ['the list answers in one query', 'a page of 50 recipes stays under 40 ms'],
  },
  UI: {
    file: 'src/ui/RecipeCard.tsx',
    found: ['The card sets its own colours, so dark mode misses it;', 'it should take the theme tokens.'],
    tests: ['the card follows the theme', 'a long title wraps without hiding the time'],
  },
  A11Y: {
    file: 'src/ui/Dialog.tsx',
    found: ['Focus goes back to the page top when a dialog closes;', 'it should go back to the button that opened it.'],
    tests: ['focus returns to the opener', 'Escape closes and announces it'],
  },
  PERF: {
    file: 'src/app/routes.tsx',
    found: ['The planner and its chart library load on every page;', 'only the planner route needs them.'],
    tests: ['the start page loads no chart code', 'first paint under 1.2 s on the slow profile'],
  },
  TEST: {
    file: 'e2e/checkout.spec.ts',
    found: ['The test clicks Pay before the price has loaded, so it', 'fails about one run in eight.'],
    tests: ['waits for the price, not a timeout', '50 runs in a row pass'],
  },
  OPS: {
    file: 'deploy/pipeline.yml',
    found: ['The deploy builds twice: once for the tests and once', 'for the release, so they can differ.'],
    tests: ['one build is tested and released', 'a failed health check rolls back'],
  },
}

const key = (c: DemoCard) => c.title.split(' - ')[0] ?? `TASK-${String(c.n)}`
/** The card's title without its key, as a tab name. */
export const cardName = (c: DemoCard): string => c.title.split(' - ').slice(1).join(' - ') || c.title

/** A believable agent session working on a card: read, plan, change, test, report. */
export function workScript(c: DemoCard): string[] {
  const w = WORK[c.area]
  const test = w.file.replace(/\.(tsx?|yml)$/, (x) => (x === '.yml' ? '.test.ts' : `.test${x}`))
  return [
    `> Work on TASK-${String(c.n)}: ${cardName(c).toLowerCase()}.`,
    '',
    `● Reading the card ${key(c)} and its acceptance checks…`,
    '● Read docs/architecture.md (212 lines)',
    `● Read ${w.file} (148 lines)`,
    '',
    '● What I found:',
    `  ${w.found[0]}`,
    `  ${w.found[1]}`,
    '',
    '● Plan:',
    '  1. Fix the cause, not the symptom',
    '  2. A test for each acceptance check',
    '  3. Tick the card checks as they pass',
    '',
    `● Update(${w.file})`,
    '  ⎿  Updated with 14 additions and 22 removals',
    `● Update(${test})`,
    '  ⎿  Updated with 31 additions',
    '',
    `● Bash(npm test -- ${test})`,
    `  ✓ ${w.tests[0]} (41 ms)`,
    `  ✓ ${w.tests[1]} (9 ms)`,
    '  Test Files  1 passed (1)',
    '       Tests  2 passed (2)',
    '',
    '● Bash(npm run lint && npm run typecheck)',
    '  ⎿  0 problems',
    '',
    `● Card ${key(c)}: all checks ticked. Asking for a review.`,
  ]
}

export function reviewScript(c: DemoCard): string[] {
  return [
    `> Review TASK-${String(c.n)} against its card. Run the tests yourself.`,
    '',
    '● Read the card, the branch diff (9 files, +214 −87)',
    '● Bash(npm test)',
    '  Test Files  48 passed (48)',
    '       Tests  412 passed (412)',
    '',
    '● Findings:',
    '  1. The empty state has no heading for screen readers.',
    '  2. A retry after a timeout sends the request twice.',
    '     The second one needs the same idempotency key.',
    '',
    '● Fixed 2 in place, with a test that times out once.',
    '● 1 is a one-line change; left for the author.',
    '',
    'VERDICT: CHANGES (one small fix left)',
  ]
}

const LEAD = [
  '> Plan this week from the board. Start helpers for the open bugs.',
  '',
  '● Reading the board: 12 open bugs, 3 in progress, 2 waiting on review.',
  '● The two auth bugs share a cause; one helper takes both.',
  '',
  '● Started 2 helpers on the cards in progress:',
  '  ├─ one on Ember (its plan ends soonest)',
  '  └─ one on Tide (fresh this week)',
  '',
  '● Explore agent: which cards touch the same files…',
  '  ⎿  2 pairs found; they go to the same helper next time',
  '',
  '● While they work: the release notes draft.',
  '● Write(docs/release-2.4.md)',
  '  ⎿  Wrote 38 lines',
  '',
  '● Waiting on the helpers. I check back when one reports.',
]

const DOCS = [
  '> Write the API guide for the recipes endpoint.',
  '',
  '● Read src/api/recipes.ts, src/api/schema.ts',
  '● Write(docs/api/recipes.md)',
  '  ⎿  Wrote 164 lines',
  '● Bash(npm run docs:check)',
  '  ⎿  every example request runs and matches its answer',
  '',
  '● Done: docs/api/recipes.md, linked from the README.',
]

/** The tabs open when the demo loads: a lead with two helpers and an Explore sub-agent, a review, a finished one. */
export function startTerminal(work: readonly DemoCard[], review: DemoCard | undefined): DemoTerminal {
  const [a, b] = work
  const tabs: DemoTab[] = [{ id: '1', name: 'Plan the week', account: 'nova', parent: '', alive: true, lines: LEAD }]
  if (a)
    tabs.push({
      id: '2',
      name: `TASK-${String(a.n)}`,
      account: 'ember',
      parent: '1',
      alive: true,
      reviewCard: a.n,
      lines: workScript(a),
    })
  if (b) {
    tabs.push({
      id: '3',
      name: cardName(b),
      account: 'tide',
      parent: '1',
      alive: true,
      reviewCard: b.n,
      lines: workScript(b),
    })
  }
  if (review) {
    tabs.push({
      id: '4',
      name: `Review TASK-${String(review.n)}`,
      account: 'nova',
      parent: '',
      alive: true,
      lines: reviewScript(review),
    })
  }
  tabs.push({ id: '5', name: 'API guide', account: '', parent: '', alive: false, exit: 0, lines: DOCS })
  const subs: DemoSub[] = [
    { id: 's1', parent: '1', type: 'Explore', description: 'Find cards that touch the same files', state: 'running' },
  ]
  return { tabs, subs, view: tabs.filter((t) => t.alive).map((t) => t.id), active: '2' }
}

/** What a tab started from New agent prints. */
export function newAgentScript(folder: string, profile: string): string[] {
  return [
    `> (new ${profile} agent in ${folder})`,
    '',
    '● Ready. Reading the project README and the open cards…',
    '● 3 cards fit this folder. Which one should I take?',
  ]
}

export function loginScript(account: string): string[] {
  return [
    `> Log in for ${account}`,
    '',
    '  Type /login and sign in in the browser window it opens.',
    '  (Demo: nothing to sign in to.)',
  ]
}
