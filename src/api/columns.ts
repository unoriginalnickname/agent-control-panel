/**
 * The columns of every board, in their order: the one place in the page that writes them. The hub's tools have the
 * same list (`columns.py`), and a test of the hub (`tests/test_columns.py`) holds the two equal.
 */
export const COLUMNS = [
  'Ideas',
  'Bugs',
  'Planned',
  'Queue',
  'In Progress',
  'Agent Review',
  'Your Look',
  'Parked',
  'Done',
] as const

export type Column = (typeof COLUMNS)[number]

export const [IDEAS, BUGS, PLANNED, QUEUE, WORKING, REVIEW, LOOK, PARKED, DONE] = COLUMNS
