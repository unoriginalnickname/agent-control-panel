import { expect, it } from 'vitest'
import { RUN_ENDS, demoTests } from './tests'

it('has one run on its way that ends after a while, each page a stand-in page', () => {
  const now = new Date('2026-03-14T12:00:00').getTime()
  const base = 'https://demo.example/app/'
  const results = (at: number) => demoTests(now, at, base).map((r) => r.result)
  expect(results(now)).toEqual(['running', 'pass', 'fail', 'pass'])
  expect(results(now + RUN_ENDS)[0]).toBe('pass')
  expect(demoTests(now, now, base)[0]?.page).toBe('https://demo.example/app/demo/tests.html?run=t4')
})
