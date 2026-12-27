import { useEffect } from 'react'
import { linesOf } from '@app/core/reading/sentences'
import { useReader } from './use-reader'

/** She holds the last sign for a moment before she steps out. */
const HOLD_MS = 900

/** Signs one thing to them, where their own picture was, and then makes way again. */
export function useTeller(base?: string) {
  const { view, send } = useReader(base)
  const isDone = view.phase === 'done'
  useEffect(() => {
    if (!isDone) return
    const timer = setTimeout(() => send({ type: 'close' }), HOLD_MS)
    return () => clearTimeout(timer)
  }, [isDone, send])

  return {
    view,
    isOn: view.phase !== 'empty',
    tell: (text: string) => {
      send({ type: 'open', lines: linesOf(text) })
      send({ type: 'start' })
    },
    ended: () => send({ type: 'ended' }),
    stop: () => send({ type: 'close' }),
  }
}
export type Teller = ReturnType<typeof useTeller>
