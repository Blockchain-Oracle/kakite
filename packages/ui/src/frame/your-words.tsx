// Your words, and a way to put each one right without doing the rest again.
import { gapsIn } from '@kakite/core/cards/card'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Reply } from '../parts/reply.tsx'
import { useShape } from './shape-context.ts'
import { typeHere } from '../parts/focus.ts'

/** Fewer words than this are a word or a name, not a sentence. */
const WHOLE_SENTENCE = 4
const bare = (word: string) => word.replaceAll(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, '')

/** `words` are the ones two readings didn't agree on, and `other` is all of the second one. */
export type Doubt = { words: string[]; other: string }

export const wordsIn = (text: string) => text.toLowerCase().split(/\s+/).map(bare).filter(Boolean)

/** Asked for one word, people often sign the whole sentence again. Then it takes the place of every sentence it's a new version of. */
function sayAgain(words: string, said: string) {
  const now = new Set(wordsIn(said))
  if (now.size < WHOLE_SENTENCE) return undefined
  const sentences = words.match(/[^.!?]+[.!?]*\s*/g) ?? []
  const isAgain = (one: string) => {
    const its = wordsIn(one)
    return its.filter((word) => now.has(word)).length >= its.length / 2
  }
  const first = sentences.findIndex(isAgain),
    last = sentences.findLastIndex(isAgain)
  return first < 0
    ? undefined
    : [...sentences.slice(0, first), `${said.trim()} `, ...sentences.slice(last + 1)].join('').trim()
}

/** A part that's left open is one thing to press, however many words are in it. */
const BETWEEN = /(\s+)(?![^[\]\n]*\])/,
  OPEN = /\[[^[\]\n]+\]/,
  isGap = (part: string) => gapsIn({ words: part }).length > 0

/** One word becomes another. What stood around it stays: "Friday." turns into "Monday." */
export function putIn(words: string, at: number, said: string) {
  const parts = words.split(BETWEEN),
    old = parts[at] ?? '',
    core = isGap(old) ? OPEN.exec(old)![0] : bare(old)
  let now = said.trim().replace(/[.!?]+$/, '')
  // A word signed by itself comes back as a sentence, with a capital. In the middle of yours it's only a word.
  if (/^\p{Ll}/u.test(core) && /^\p{Lu}\p{Ll}/u.test(now)) now = now.charAt(0).toLowerCase() + now.slice(1)
  parts[at] = core ? old.replace(core, () => now) : now
  return parts
    .join('')
    .replaceAll(/[^\S\n]{2,}/g, ' ')
    .trim()
}

/** Which of the parts are inside something to look at again. `phrases` are pieces of the words, `words` are single ones. */
function marked(parts: string[], phrases: string[], words: string[]) {
  const whole = parts.join(''),
    spots = phrases.map((phrase) => [whole.indexOf(phrase), phrase.length] as const).filter(([at]) => at >= 0)
  let from = 0
  return parts.map((part) => {
    const start = from
    from += part.length
    return (
      Boolean(part.trim()) && (words.includes(bare(part)) || spots.some(([at, long]) => start < at + long && from > at))
    )
  })
}

type Props = {
  small?: ReactNode
  /** What can be put right. */
  words: string
  /** What was made of them in another language. It stands above them, bigger, and it's what goes out. */
  over?: { words: string; language: string } | undefined
  /** They're about to change, so they can't be pressed yet. */
  still?: boolean
  /** Pieces of it the writer wasn't sure of. */
  look?: string[]
  doubt?: Doubt | undefined
  /** `whole` when a sentence was signed again, and not only a word. */
  change: (words: string, whole: boolean) => void
  /** Reads the film of it once more. */
  lookAgain?: (() => void) | undefined
  /** They looked at the second reading: it was right, or it wasn't. */
  settle?: (isOther: boolean) => void
  /** Put away. */
  done?: () => void
  children?: ReactNode
}

export function YourWords({
  small,
  words,
  over,
  still = false,
  look = [],
  doubt,
  change,
  lookAgain,
  settle,
  done,
  children,
}: Props) {
  const { sign } = useShape()
  const [picked, setPicked] = useState<number>()
  const [typed, setTyped] = useState<string>()
  const [at, setAt] = useState(0)
  const line = useRef<HTMLSpanElement>(null)
  const parts = words.split(BETWEEN),
    unsure = marked(parts, look, doubt?.words ?? [])
  const shut = () => {
    setPicked(undefined)
    setTyped(undefined)
  }
  const put = (said: string) => {
    if (picked !== undefined && said.trim()) {
      const whole = sayAgain(words, said)
      change(whole ?? putIn(words, picked, said), whole !== undefined)
    }
    shut()
  }
  const old = picked === undefined ? '' : bare(parts[picked] ?? '')
  // A letter has many words. Tab goes past them all at once, and the arrows go from one to the next.
  const walk = (press: KeyboardEvent) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[press.key]
    if (!way) return
    const all = [...(line.current?.querySelectorAll('button') ?? [])],
      next = all[all.indexOf(document.activeElement as HTMLButtonElement) + way]
    if (next) {
      press.preventDefault()
      next.focus()
    }
  }

  return (
    <Reply
      small={small}
      done={done}
      more={
        <>
          {picked !== undefined && typed === undefined && (
            <div className="gap">
              <button type="button" className="dark white" onClick={() => sign({ says: `Only “${old}”`, got: put })}>
                Sign it again
              </button>
              <button type="button" className="dark" onClick={() => setTyped(old)}>
                Type it
              </button>
              {lookAgain && (
                <button
                  type="button"
                  className="dark"
                  onClick={() => {
                    shut()
                    lookAgain()
                  }}
                >
                  Look again
                </button>
              )}
            </div>
          )}
          {typed !== undefined && (
            <form
              className="gap retype"
              onSubmit={(sent) => {
                sent.preventDefault()
                put(typed)
              }}
            >
              <input
                aria-label={`Instead of “${old}”`}
                value={typed}
                ref={typeHere}
                autoComplete="off"
                onChange={(now) => setTyped(now.target.value)}
                onKeyDown={(press) => {
                  if (press.key === 'Escape') {
                    press.preventDefault()
                    shut()
                  }
                }}
              />
              <button type="submit" className="dark white">
                That’s it
              </button>
            </form>
          )}
          {doubt && picked === undefined && (
            <>
              <p className="fine">Or did you sign “{doubt.other}”?</p>
              <div className="gap">
                <button type="button" className="dark white" onClick={() => settle?.(true)}>
                  Yes, that
                </button>
                <button type="button" className="dark" onClick={() => settle?.(false)}>
                  No, it’s right
                </button>
              </div>
            </>
          )}
          {!doubt && picked === undefined && unsure.includes(true) && (
            <p className="fine">Are the marked words right?</p>
          )}
          {picked === undefined && children}
        </>
      }
    >
      {over && (
        <span className="fixes over-it" lang={over.language} dir="auto">
          {over.words}
        </span>
      )}
      {still ? (
        <span className="fixes still" data-under={over && ''}>
          {words}
        </span>
      ) : (
        <span className="fixes" data-under={over && ''} ref={line}>
          {parts.map((part, i) => {
            if (!part.trim()) return part
            // What stands right behind it isn't open.
            const gap = isGap(part) ? OPEN.exec(part) : null,
              press = (
                <button
                  key={i}
                  type="button"
                  tabIndex={i === at || (i === 0 && !parts[at]?.trim()) ? 0 : -1}
                  className={gap ? 'unsure open' : unsure[i] ? 'unsure' : undefined}
                  aria-pressed={picked === i}
                  onKeyDown={walk}
                  onFocus={() => setAt(i)}
                  onClick={() => {
                    setTyped(undefined)
                    setPicked(picked === i ? undefined : i)
                  }}
                >
                  {gap ? gap[0].slice(1, -1) : part}
                </button>
              )
            return gap ? (
              <span key={i} className="unbroken">
                {part.slice(0, gap.index)}
                {press}
                {part.slice(gap.index + gap[0].length)}
              </span>
            ) : (
              press
            )
          })}
        </span>
      )}
    </Reply>
  )
}
