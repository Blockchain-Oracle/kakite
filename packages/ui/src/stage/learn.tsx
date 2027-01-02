// "Show them how to sign thank you." Whoever signs to you does it, and they try it in front of the same camera. Nobody hears what they try.
import { MOST_PHRASE } from '@kakite/core/kept/thing'
import { saidToSigner } from '@kakite/core/signing/to-sign'
import { howClose } from '@kakite/core/signing/tries'
import type { Talk } from '@kakite/core/talk/talk'
import { useEffect, useEffectEvent, useState } from 'react'
import { typeHere } from '../parts/focus.ts'
import { useEngine } from '../use/provider.tsx'
import { Says } from './ask.tsx'
import type { OnStage } from './on-stage.ts'
import { useTypesAtNotch } from './types.tsx'

/** What people want to be able to say first. Anything else is signed or typed. */
const FIRST = ['Thank you', 'Nice to meet you', 'How are you?'],
  /** Long enough to see where a sign ends. */ BETWEEN_MS = 1_300,
  HEADING = { same: 'That’s it!', nearly: 'Nearly.', else: 'Look once more.' }
/** The words as they'd stand in a sentence of their own. */
const ended = (words: string) => (/[.!?…]$/.test(words) ? words : `${words}.`)

/** What the camera reads is for this step, and for no other one: it can come when they've gone on already. */
function useTries(talk: Talk, got: (its: string) => void) {
  const hears = useEffectEvent(got)
  useEffect(() => talk.tries((its) => hears(its)), [talk])
}

/** `words`: what they learn. Empty: it isn't picked yet. */
export function TheyLearn({ on, words }: { on: OnStage; words: string }) {
  const { teaches } = useEngine().stage,
    { talk } = on
  useEffect(() => talk.teaches(), [talk])
  const another = () => {
    talk.showsNothing()
    teaches('')
  }
  const back = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    if (words) another()
    else teaches(undefined)
  })
  useEffect(() => {
    const pressed = (press: KeyboardEvent) => back(press)
    document.addEventListener('keydown', pressed)
    return () => document.removeEventListener('keydown', pressed)
  }, [])
  return words ? <Shows key={words} on={on} words={words} another={another} /> : <Picks on={on} />
}

function Picks({ on: { talk, turn, isReading } }: { on: OnStage }) {
  const { teaches } = useEngine().stage,
    [isTyping, setIsTyping] = useState(false),
    /** What their hands say so far. */ reads = (turn?.begun || isReading) && turn?.words
  useTries(talk, (its) => teaches(its.replace(/\.$/, '')))
  if (isTyping) return <TypesIt got={teaches} close={() => setIsTyping(false)} />
  return (
    <Says
      more={reads || 'Sign it, or pick one.'}
      acts={
        <>
          {FIRST.map((one) => (
            <button key={one} type="button" onClick={() => teaches(one)}>
              {one}
            </button>
          ))}
          <button type="button" onClick={() => setIsTyping(true)}>
            Type it
          </button>
          <button type="button" onClick={() => teaches(undefined)}>
            Not now
          </button>
        </>
      }
    >
      What do you want to show them?
    </Says>
  )
}

const TYPES = 'What they learn'
function TypesIt({ got, close }: { got: (words: string) => void; close: () => void }) {
  const [words, setWords] = useState('')
  useTypesAtNotch()
  return (
    <form
      className="stage-types"
      onSubmit={(sent) => {
        sent.preventDefault()
        if (words.trim()) got(words)
      }}
    >
      <input
        ref={typeHere}
        aria-label={TYPES}
        placeholder={TYPES}
        value={words}
        maxLength={MOST_PHRASE}
        autoComplete="off"
        enterKeyHint="go"
        onChange={(typed) => setWords(typed.target.value)}
      />
      <div>
        <button type="submit" data-main="">
          Show them
        </button>
        <button type="button" onClick={close}>
          Not now
        </button>
      </div>
    </form>
  )
}

function Shows({ on: { talk, signs }, words, another }: { on: OnStage; words: string; another: () => void }) {
  const { teaches } = useEngine().stage,
    [tried, setTried] = useState<string>(),
    is = tried === undefined ? undefined : howClose(words, tried),
    isDone = signs?.phase === 'done'
  const again = () => {
    setTried(undefined)
    talk.showsAgain(true)
  }
  useTries(talk, (its) => {
    // Whoever knows what they're doing can say "again" with their hands. "Thank you" is what they were shown.
    const asks = howClose(words, its) === 'else' ? saidToSigner(its) : undefined
    if (asks === 'again' || asks === 'slower') again()
    else setTried(its)
  })
  useEffect(() => talk.shows(words), [talk, words])
  // Over and over, until they've got it.
  useEffect(() => {
    if (!isDone || is === 'same') return
    const timer = setTimeout(() => talk.showsAgain(), BETWEEN_MS)
    return () => clearTimeout(timer)
  }, [talk, isDone, is])
  return (
    <Says
      more={
        <>
          <q>{ended(words)}</q>
          {/* What it read always stands there: it can be wrong about it, and only they know. */}
          {tried !== undefined && <small role="status">I read “{tried}”</small>}
        </>
      }
      acts={
        <>
          <button type="button" data-main={is === 'same' ? undefined : ''} onClick={again}>
            Again, slower
          </button>
          <button type="button" data-main={is === 'same' ? '' : undefined} onClick={another}>
            Another one
          </button>
          {/* Maybe it was never a try. */}
          {is === 'else' && tried && (
            <button
              type="button"
              onClick={() => {
                talk.tell(tried)
                setTried(undefined)
              }}
            >
              Say it to them
            </button>
          )}
          <button type="button" onClick={() => teaches(undefined)}>
            Done
          </button>
        </>
      }
    >
      {is ? HEADING[is] : 'Do this with me.'}
    </Says>
  )
}
