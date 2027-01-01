// One sentence from Kakite in the black shape, and the little buttons under it. Nearly everything it says by itself is one of these.
import { askedBy } from '@kakite/core/sentence/pressed-by'
import { RotateCw, Undo2 } from 'lucide-react'
import { use, type ReactNode } from 'react'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { PartOf } from '../frame/shape-context.ts'
import { Keys } from '../parts/keys.tsx'
import { usePasses } from '../use/passes.ts'
import { OwnSays, SignIt } from './sign-it.tsx'
import { useSignedAnswers } from './signed-answers.ts'

export type Act = {
  /** What's on the button, and what can be signed instead of pressing it. */ says: string
  does: () => void
  /** What's drawn, if it's something else than the words. */ shows?: ReactNode
  /** The way on. Of two that are worth the same neither is. */ isMain?: boolean
  /** It's one that's on or off. */ isOn?: boolean
}

export const undoes = (does: () => void): Act => ({ says: 'Undo', does, shows: <Undo2 size={21} aria-hidden /> })

/** Long enough to read, and to reach for a button. */
const READ_IT_MS = 2_600,
  A_LETTER_MS = 70
export const PRESS_IT_MS = 9_000
/** What they stopped can be taken up again this long. */
export const UNDO_MS = 5_000
/** Then they've walked away. */
export const WAITS_MS = 60_000
const HOW_LONG = { long: PRESS_IT_MS, waits: WAITS_MS }

const QUOTED = /(“[^”]+”)/
/** Keys in a sentence look like keys. */
const withKeys = (says: string, keys: string[]) => {
  const [before, ...after] = says.split(keys.join(' '))
  return after.length ? (
    <>
      {before}
      <Keys says={keys} />
      {after.join(keys.join(' '))}
    </>
  ) : (
    says
  )
}
/** What stands in quotation marks they signed, or could sign. It isn't Kakite's voice, so it has other letters. */
export const withTheirs = (says: string): ReactNode[] =>
  says.split(QUOTED).map((part, i) =>
    i % 2 ? (
      <span key={i} className="quote">
        {part}
      </span>
    ) : (
      part
    ),
  )

export const Tells = ({ logo, small, children }: { logo?: ReactNode; small?: ReactNode; children: ReactNode }) => (
  <p className="tells">
    {logo}
    {children}
    {small && <small>{small}</small>}
  </p>
)

export function Pills({
  acts,
  isHalf,
  children,
}: {
  acts: readonly Act[]
  /** Two words of theirs to pick from. */ isHalf?: boolean
  children?: ReactNode
}) {
  if (!acts.length && !children) return null
  return (
    <div className={isHalf ? 'pills half' : 'pills'}>
      {acts.map(({ says, does, shows, isMain, isOn }) => (
        <button
          key={says}
          type="button"
          className={isMain ? 'main' : undefined}
          aria-label={shows ? says : undefined}
          title={shows ? says : undefined}
          aria-pressed={isOn}
          onClick={does}
        >
          {shows ?? says}
        </button>
      ))}
      {children}
    </div>
  )
}

export type OneLine = {
  says: string
  /** The keys that are named in it. */ keys?: string[] | undefined
  /** Smaller, under it. */ small?: string | undefined
  logo?: ReactNode
  /** It's done, with the arrow that takes it back at the right. If there's a picture of it, that's on a tile at the left. */
  done?: ReactNode
  /** Words that are for them to take, under it. */ words?: string | undefined
  acts?: Act[] | undefined
  isHalf?: boolean | undefined
  /** It didn't work, and can be tried again. */ again?: (() => void) | undefined
  /** It has something to press, so it stays longer. `waits`: they're busy with something else, so it waits for them. */
  stays?: keyof typeof HOW_LONG | undefined
  lasts?: number | undefined
  /** It's one long sentence, and nothing else is there: on one line. */ isWide?: boolean | undefined
}

/** `gone`: nobody pressed anything. Without it the line belongs to something else, and doesn't go by itself. */
export function Line({
  says,
  keys,
  small,
  logo,
  done,
  words: theirs,
  acts = [],
  isHalf,
  again,
  stays,
  lasts,
  isWide,
  gone,
  isQuiet,
  isBeside = false,
  children,
}: OneLine & {
  gone?: (() => void) | undefined
  /** It stands under something of theirs. “Sign this to me” is about that, and so is what they sign, unless that hands it on. */ isBeside?: boolean
  /** More buttons. */ children?: ReactNode
  /** Their camera is on, or somebody talks: it's signed when they ask, and not by itself. */ isQuiet?: boolean
}) {
  const all = again ? [...acts, { says: 'Try again', does: again }] : acts,
    isAlone = Boolean(again) && !acts.length,
    words = small ? `${says} ${small}` : says
  // On their paper a question lies there until it's answered.
  const isLeft = use(AnswerOnPaper) && stays === 'waits'
  usePasses(
    gone && !isLeft ? (lasts ?? Math.max(stays ? HOW_LONG[stays] : READ_IT_MS, words.length * A_LETTER_MS)) : undefined,
    gone ?? (() => {}),
  )
  const isPart = Boolean(use(PartOf))
  useSignedAnswers(isBeside && !isPart ? [] : all, askedBy(says))
  return (
    <div
      className="tell"
      data-again={isAlone ? '' : undefined}
      data-wide={isWide ? '' : undefined}
      data-done={done ? '' : undefined}
      role="status"
    >
      {done && done !== true && <span className="tile">{done}</span>}
      <Tells logo={logo} small={small}>
        {keys ? withKeys(says, keys) : withTheirs(says)}
      </Tells>
      {theirs && (
        <p className="theirs" dir="auto">
          {theirs}
        </p>
      )}
      {!isBeside && (isQuiet ? <SignIt words={words} byRequest /> : <OwnSays words={words} />)}
      {isAlone ? (
        <button type="button" className="again" aria-label="Try again" title="Try again" onClick={again}>
          <RotateCw size={21} strokeWidth={2.2} aria-hidden />
        </button>
      ) : (
        <Pills acts={all} isHalf={Boolean(isHalf)}>
          {children}
        </Pills>
      )}
    </div>
  )
}
