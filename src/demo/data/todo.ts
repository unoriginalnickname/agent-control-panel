import type { TodoList } from '../../api/types'

/** The owner's own to-do list (TODO.md on the real hub): four parts, a few items each. */
export const TODO: TodoList = {
  parts: [
    {
      name: 'Now',
      items: [
        { text: 'Review the reset-mail fix before the release', done: false, topic: 'release' },
        { text: 'Answer the driver on the full test run', done: false, topic: null },
      ],
    },
    {
      name: 'Soon',
      items: [
        { text: 'Write the release notes for 2.4', done: false, topic: 'release' },
        { text: 'Try the planner on a small phone', done: false, topic: 'ui' },
        { text: 'Move the backups to the new bucket', done: false, topic: 'ops' },
      ],
    },
    {
      name: 'Someday',
      items: [
        { text: 'A print view for recipes', done: false, topic: 'ui' },
        { text: 'Offline mode for the shopping list', done: false, topic: null },
      ],
    },
    {
      name: 'Done',
      items: [
        { text: 'Rotate the API keys', done: true, topic: 'ops' },
        { text: 'Ship dark mode', done: true, topic: 'ui' },
      ],
    },
  ],
}
