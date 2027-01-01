// Everything Kakite asks or offers by itself: whose it is, why it's there, what it would do, and what can be answered.
// It's only words and answers, so it knows nothing about where it stands: alone, beside your small picture, or under the big one.
import { askedBy } from '@kakite/core/sentence/pressed-by'
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import { device } from '../engine/device.ts'
import { usePasses } from '../use/passes.ts'
import { useSignedAnswers } from './signed-answers.ts'

export type Answer = {
  /** What's on the button, and what can be signed instead of pressing it. */ says: string
  does: () => void
  /** What's drawn, if it's more than the words. */ shows?: ReactNode
  isMain?: boolean
  /** It can't be taken back, so a signed one is read twice. */ isFinal?: boolean
}
export type Asked = {
  icon?: ReactNode
  /** It has its own shape already, so it isn't put on white. */ isOwnIcon?: boolean
  why?: string | undefined
  says: string
  /** Words for them to sign, not Kakite's own. */ isTheirs?: boolean
  isWide?: boolean
  /** Something that's due is larger, and once the room is lit, larger still. */ size?: 'due' | 'lit' | undefined
  /** How long it stays. Without it, it waits, or somebody else takes it away. */ goesIn?: number | undefined
  /** It's taken away after so long, and the time that's left is shown, as a line that gets shorter. */ leftMs?: number
  /** Nobody is writing anything right now, so the keys may press the main button. */ takesKeys?: boolean
  /** Its time is up, or they pressed Escape. */ gone: () => void
  answers: readonly Answer[]
}

export function Question({
  icon,
  isOwnIcon,
  why,
  says,
  isTheirs,
  isWide,
  size,
  goesIn,
  leftMs,
  takesKeys = false,
  gone,
  answers,
}: Asked) {
  const main = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (takesKeys) main.current?.focus({ preventScroll: true })
  }, [takesKeys])
  const isHeld = usePasses(goesIn, gone)
  const leave = useEffectEvent(gone)
  useEffect(() => {
    const { over } = device()
    if (over?.stands) return over.stands(() => leave())
    const pressed = (press: KeyboardEvent) => {
      if (press.key !== 'Escape' || press.defaultPrevented) return
      press.preventDefault()
      leave()
    }
    document.addEventListener('keydown', pressed)
    return () => document.removeEventListener('keydown', pressed)
  }, [])
  useSignedAnswers(answers, !isTheirs && askedBy(says))
  return (
    <div className="arrival" role="status" data-wide={isWide ? '' : undefined} data-size={size}>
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
          <button
            key={name}
            ref={isMain ? main : undefined}
            type="button"
            className={isMain ? 'yes' : undefined}
            aria-label={name}
            onClick={does}
          >
            {shows ?? name}
          </button>
        ))}
      </span>
      {leftMs && !isHeld && <span className="arrival-time" style={{ animationDuration: `${leftMs}ms` }} />}
    </div>
  )
}
