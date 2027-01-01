// "Show them how to sign thank you." The signer does it, and they try it in front of the same camera.
import type { OpenSigner } from '@kakite/core/signing/signer'
import { saidToSigner } from '@kakite/core/signing/to-sign'
import { howClose } from '@kakite/core/signing/tries'
import type { Talk } from '@kakite/core/talk/talk'
import { MOST_PHRASE } from '@kakite/core/kept/thing'
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '../parts/button.tsx'
import { lesson } from '../use/phrases.ts'

/** What people want to be able to say first. Anything else is signed or typed. */
const FIRST = ['Thank you', 'Nice to meet you', 'How are you?', 'Good morning', 'See you soon', 'Do you want a coffee?']

/** Long enough to see where a sign ends. */
const BETWEEN_MS = 1_300
const never = () => () => {}
const usePhase = (signer: OpenSigner | undefined) =>
  useSyncExternalStore(
    signer?.listen ?? never,
    () => signer?.now.phase,
    () => undefined,
  )

/** The words as they'd stand in a sentence of their own. */
const ended = (words: string) => (/[.!?…]$/.test(words) ? words : `${words}.`)

/** What the camera reads is for this step, and for no other one: it can come when they've gone on already. */
function useTries(talk: Talk, got: (its: string) => void) {
  const hears = useEffectEvent(got)
  useEffect(() => talk.tries((its) => hears(its)), [talk])
}
/** What was pressed is gone, so the keyboard and a screen reader go on from here. */
function useNextStep() {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
  }, [])
  return heading
}

const done = () => lesson.set(undefined)
const pick = (what: string) => {
  const its = what.trim()
  if (its) lesson.set(its.charAt(0).toLocaleUpperCase() + its.slice(1))
}

export function Lesson({
  talk,
  signer,
  words,
  isFlat,
}: {
  talk: Talk
  signer: OpenSigner | undefined
  words: string
  isFlat: boolean
}) {
  useEffect(() => talk.teaches(), [talk])
  const another = () => {
    talk.showsNothing()
    lesson.set('')
  }
  const back = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    if (words) another()
    else done()
  })
  useEffect(() => {
    const pressed = (press: KeyboardEvent) => back(press)
    document.addEventListener('keydown', pressed)
    return () => document.removeEventListener('keydown', pressed)
  }, [])
  return words ? (
    <Shows key={words} talk={talk} signer={signer} words={words} isFlat={isFlat} another={another} />
  ) : (
    <Picks talk={talk} />
  )
}

function Picks({ talk }: { talk: Talk }) {
  const [typed, setTyped] = useState(''),
    heading = useNextStep()
  useTries(talk, (its) => pick(its.replace(/\.$/, '')))
  return (
    <div className="talk-lesson">
      <h2 ref={heading} tabIndex={-1}>
        What do you want to show them?
      </h2>
      <p>Sign it, or pick one.</p>
      <div className="gap">
        {FIRST.map((one) => (
          <Button key={one} look="plain" onClick={() => pick(one)}>
            {one}
          </Button>
        ))}
      </div>
      <form
        className="talk-type field"
        onSubmit={(sent) => {
          sent.preventDefault()
          pick(typed)
        }}
      >
        <input
          aria-label="Or type it"
          placeholder="Or type it"
          value={typed}
          maxLength={MOST_PHRASE}
          autoComplete="off"
          enterKeyHint="go"
          onChange={(now) => setTyped(now.target.value)}
        />
        {typed.trim() ? (
          <Button type="submit">Show them</Button>
        ) : (
          <Button look="plain" onClick={done}>
            Not now
          </Button>
        )}
      </form>
    </div>
  )
}

const HEADING = { same: 'That’s it!', nearly: 'Nearly.', else: 'Look once more.' }
function Shows({
  talk,
  signer,
  words,
  isFlat,
  another,
}: {
  talk: Talk
  signer: OpenSigner | undefined
  words: string
  isFlat: boolean
  another: () => void
}) {
  const [tried, setTried] = useState<string>(),
    heading = useNextStep(),
    is = tried === undefined ? undefined : howClose(words, tried),
    isDone = usePhase(signer) === 'done'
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
    <div className="talk-lesson" data-flat={isFlat ? '' : undefined}>
      <div role="status">
        <h2 ref={heading} tabIndex={-1}>
          {is ? HEADING[is] : 'Do this with me.'}
        </h2>
        {/* What it read always stands there: it can be wrong about it, and only they know. */}
        <p>
          {tried !== undefined && <>I read “{tried}” </>}
          {is !== 'same' && <>It means: {ended(words)}</>}
        </p>
      </div>
      <div className="gap">
        <Button look={is === 'same' ? 'plain' : 'main'} onClick={again}>
          Again, slower
        </Button>
        <Button look={is === 'same' ? 'main' : 'plain'} onClick={another}>
          Another one
        </Button>
        {/* Maybe it was never a try. */}
        {is === 'else' && tried && (
          <Button
            look="plain"
            onClick={() => {
              talk.tell(tried)
              setTried(undefined)
            }}
          >
            Say it to them
          </Button>
        )}
        <Button look="plain" onClick={done}>
          Done
        </Button>
      </div>
    </div>
  )
}
