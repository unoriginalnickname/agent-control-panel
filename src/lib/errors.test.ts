import { expect, it } from 'vitest'
import { errorDetails, errorText } from './errors'

it('errorText gives the message of anything thrown', () => {
  expect(errorText(new Error('x'))).toBe('x')
  expect(errorText('y')).toBe('y')
  expect(errorText(3)).toBe('3')
})

it('errorDetails gives the stack when there is one', () => {
  const e = new Error('boom')
  expect(errorDetails(e)).toBe(e.stack)
  const bare = new Error('bare')
  bare.stack = undefined
  expect(errorDetails(bare)).toBe('bare')
  expect(errorDetails('z')).toBe('z')
})
