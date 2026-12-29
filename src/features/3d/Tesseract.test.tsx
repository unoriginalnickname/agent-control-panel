import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { fakeContext } from '../../../test/fakeCanvas'
import { Tesseract } from './Tesseract'

it('draws once per size without leaving a frame loop through polling, visibility changes or teardown', () => {
  const { ctx, calls } = fakeContext()
  Object.defineProperty(ctx, 'canvas', { value: document.createElement('canvas') })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  const frame = vi.spyOn(window, 'requestAnimationFrame')
  const view = render(<Tesseract size={28} />)
  expect(screen.getByRole('img', { name: /tesseract/ })).toHaveAttribute('width', '56')
  view.rerender(<Tesseract size={28} />)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(calls.filter((c) => c === 'clearRect')).toHaveLength(1)
  view.rerender(<Tesseract size={44} />)
  view.unmount()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(calls.filter((c) => c === 'clearRect')).toHaveLength(2)
  expect(frame).not.toHaveBeenCalled()
})
