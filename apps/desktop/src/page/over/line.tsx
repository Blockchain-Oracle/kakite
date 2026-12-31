// The small things that hang from the top of the screen: one line with what can be pressed on it, and a line to type in.
import { Own } from '@kakite/ui/frame/signer'
import { typeHere } from '@kakite/ui/focus'
import { Check, LockKeyhole, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import type { Line } from './now.ts'

/** Long enough to read, and to reach for a button. */
const READ_IT_MS = 2_600,
  A_LETTER_MS = 70
export const PRESS_IT_MS = 9_000
/** Then they've walked away. */
export const WAITS_MS = 60_000

/** Something passes by itself, but never from under your mouse. */
export function usePasses(ms: number | undefined, then: () => void) {
  const [held, setHeld] = useState(false),
    pass = useEffectEvent(then)
  useEffect(() => {
    if (held || ms === undefined) return
    const timer = setTimeout(pass, ms)
    return () => clearTimeout(timer)
  }, [held, ms])
  return { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false) }
}

/** More letters than this, buttons too, and the buttons go under the words. */
const IN_A_ROW = 52
const MARKS = { done: Check, lock: LockKeyhole }

export function OneLine({
  says,
  small,
  mark,
  acts = [],
  next,
  stays,
  duration,
  isStill,
}: Line & { isStill?: boolean }) {
  const hold = usePasses(
      duration ??
        (stays === 'waits' ? WAITS_MS : Math.max(stays ? PRESS_IT_MS : READ_IT_MS, says.length * A_LETTER_MS)),
      isStill ? () => {} : next,
    ),
    Mark = mark && MARKS[mark],
    isTall = Boolean(small) || [says, ...acts.map((act) => act.says)].join('').length > IN_A_ROW
  return (
    <p className={isTall ? 'strip tall' : 'strip'} role="status" {...hold}>
      {Mark && <Mark className={mark} size={20} aria-hidden />}
      <span className="line">
        {isStill ? says : <Own>{says}</Own>}
        {small && <small>{small}</small>}
      </span>
      {acts.map(({ says: name, does, aside }, i) => (
        <button key={i} type="button" className={i || aside ? 'dark' : 'dark white'} onClick={does}>
          {name}
        </button>
      ))}
      {stays && !isStill && (
        <button type="button" className="shuts" aria-label="Close" onClick={next}>
          <X size={19} aria-hidden />
        </button>
      )}
    </p>
  )
}

const ASKS = 'What do you need?'
/** Only for when it can't see them. What's typed here is something to do, never something to write. */
export function Type({
  says = ASKS,
  begins,
  take,
}: {
  /** In a call it's to them, and they hear it. */
  says?: string
  begins?: () => void
  take: (words: string) => void
}) {
  const [words, setWords] = useState('')
  return (
    <form
      className="to-type"
      onSubmit={(sent) => {
        sent.preventDefault()
        if (words.trim()) take(words.trim())
      }}
    >
      <input
        aria-label={says}
        placeholder={says}
        autoComplete="off"
        value={words}
        ref={typeHere}
        onChange={(typed) => {
          begins?.()
          setWords(typed.target.value)
        }}
      />
    </form>
  )
}
