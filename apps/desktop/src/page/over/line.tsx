// The small things that hang from the top of the screen: one line with what can be pressed on it, and a line to type in.
import { SignsContext } from '@kakite/ui/use/signer'
import { Own } from '@kakite/ui/moments/sign-it'
import { typeHere } from '@kakite/ui/focus'
import { Check, Hand, LockKeyhole, X } from 'lucide-react'
import { isValidElement, use, useState, type ReactNode } from 'react'
import type { Line } from './now.ts'
import { usePasses } from './passes.ts'
import { useSignedAnswers } from './question.tsx'

/** Long enough to read, and to reach for a button. */
const READ_IT_MS = 2_600,
  A_LETTER_MS = 70
export const PRESS_IT_MS = 9_000
/** Then they've walked away. */
export const WAITS_MS = 60_000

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
  const { hold } = usePasses(
      duration ??
        (stays === 'waits' ? WAITS_MS : Math.max(stays ? PRESS_IT_MS : READ_IT_MS, says.length * A_LETTER_MS)),
      isStill ? () => {} : next,
    ),
    Mark = mark && MARKS[mark],
    isTall = Boolean(small) || [says, ...acts.map((act) => act.says)].join('').length > IN_A_ROW
  useSignedAnswers(
    acts.flatMap(({ says: name, does }) => (typeof name === 'string' ? [{ says: name, does }] : [])),
    says.endsWith('?'),
  )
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

/* ---------- one line that can be signed ---------- */

/** What stands in it, small words too. */
const wordsIn = (it: ReactNode): string =>
  typeof it === 'string' || typeof it === 'number'
    ? String(it)
    : Array.isArray(it)
      ? it.map(wordsIn).join('')
      : isValidElement<{ children?: ReactNode }>(it)
        ? ` ${wordsIn(it.props.children)}`
        : ''
/** Kakite's own line can be signed too, by the signer that's for Kakite's own words. */
const SignLine = ({ words }: { words: string }) => {
  const { signTo } = use(SignsContext)
  return (
    <button
      type="button"
      className="shuts"
      aria-label="Sign it to me"
      title="Sign it to me"
      onClick={() => void signTo(words, { isPressed: true, whole: true })}
    >
      <Hand size={19} aria-hidden />
    </button>
  )
}
export const line = (
  says: ReactNode,
  acts: [string, () => void][] = [],
  /** One of what can be pressed signs it already. */ isSigned = false,
) => (
  <p className="strip tall" role="status">
    <span className="line">{says}</span>
    {!isSigned && <SignLine words={wordsIn(says).trim()} />}
    {acts.map(([name, does], i) => (
      <button key={name} type="button" className={i ? 'dark' : 'dark white'} onClick={does}>
        {name}
      </button>
    ))}
  </p>
)
