// Everything Kakite asks or offers by itself: whose it is, why it's there, what it would do, and what can be answered.
// It's only words and answers, so it knows nothing about where it stands: alone, beside your small picture, or under the big one.
import { pressedBy } from '@kakite/core/sentence/pressed-by'
import { useInFront } from '@kakite/ui/shape'
import { Undo2 } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import { mac } from '../bridge.ts'
import { usePasses } from './passes.ts'

export type Answer = {
  /** What's on the button, and what can be signed instead of pressing it. */ says: string
  does: () => void
  /** What's drawn, if it's more than the words. */ shows?: ReactNode
  isMain?: boolean
  /** It can't be taken back, so a signed one is read twice. */ isFinal?: boolean
}
export const undoes = (does: () => void): Answer => ({ says: 'Undo', does, shows: <Undo2 size={22} aria-hidden /> })
export type Asked = {
  icon?: ReactNode
  /** It has its own shape already, so it isn't put on white. */ isOwnIcon?: boolean
  why?: string | undefined
  says: string
  /** Words for them to sign, not Kakite's own. */ isTheirs?: boolean
  isWide?: boolean
  /** How long it stays. Without it, it waits, or somebody else takes it away. */ goesIn?: number | undefined
  /** It's taken away after so long, and the time that's left is shown, as a line that gets shorter. */ leftMs?: number
  /** Its time is up, or they pressed Escape. */ gone: () => void
  answers: readonly Answer[]
}

/** As long as it stands there, its buttons can be signed too. */
export function useSignedAnswers(answers: readonly Pick<Answer, 'says' | 'does' | 'isFinal'>[], isAsked: boolean) {
  const isThere = useRef(false)
  useEffect(() => {
    isThere.current = true
    return () => {
      isThere.current = false
    }
  }, [])
  const buttons = answers.map(({ says }) => says)
  useInFront(
    answers.length
      ? {
          said: () => undefined,
          asks: {
            isStill: () => isThere.current,
            answers: answers.map(({ says, does, isFinal }, at) => ({
              is: says,
              press: says,
              hears: (words) => pressedBy(words, { buttons, isAsked }) === at,
              does,
              isLight: !isFinal,
            })),
          },
        }
      : undefined,
  )
}

export function Question({ icon, isOwnIcon, why, says, isTheirs, isWide, goesIn, leftMs, gone, answers }: Asked) {
  const isHeld = usePasses(goesIn, gone)
  const leave = useEffectEvent(gone)
  useEffect(() => {
    void mac.ask('question', true)
    const stop = mac.hear('stop', () => leave())
    return () => {
      stop()
      void mac.ask('question', false)
    }
  }, [])
  useSignedAnswers(answers, !isTheirs && says.endsWith('?'))
  return (
    <div className="arrival" role="status" data-wide={isWide ? '' : undefined}>
      {icon && (
        <span className="arrival-logo" data-own={isOwnIcon ? '' : undefined}>
          {icon}
        </span>
      )}
      <span className="arrival-copy">
        {why && <small>{why}</small>}
        <b className={isTheirs ? 'mine' : undefined}>{says}</b>
      </span>
      <span className="arrival-answers">
        {answers.map(({ says: name, does, shows, isMain }) => (
          <button key={name} type="button" className={isMain ? 'yes' : undefined} aria-label={name} onClick={does}>
            {shows ?? name}
          </button>
        ))}
      </span>
      {leftMs && !isHeld && <span className="arrival-time" style={{ animationDuration: `${leftMs}ms` }} />}
    </div>
  )
}
