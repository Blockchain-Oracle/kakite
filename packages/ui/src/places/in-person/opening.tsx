// Before a conversation. What this place is for, and two ways to begin it. Nobody is heard and your camera is off until you press one of them.
import { Ear, Hand, Keyboard, User, VideoOff, type LucideIcon } from 'lucide-react'
import type { Keeps } from '@kakite/core/ways'
import { whichDay } from '@kakite/core/when'
import { useRef, useState } from 'react'
import { stopPlayed } from '../../data/played.ts'
import { isUsedUp } from '../../engine/signing.ts'
import { Button } from '../../parts/button.tsx'
import { DayLeaf } from '../../parts/day-leaf.tsx'
import { Face } from '../../parts/face.tsx'
import { MayIHear } from '../../moments/may-hear.tsx'
import { Round } from '../../stage/foot.tsx'
import { toSign } from '../../stage/to-sign.ts'
import { useUnderBlack } from '../../stage/on-page.ts'
import { useCamera } from '../../use/camera.ts'
import { useMe, useWays } from '../../use/me.ts'
import { useEngine } from '../../use/provider.tsx'
import { useSecondsLeft } from '../../use/signing.ts'

/** What they chose in You decides what becomes of the words. */
const STAYS: Record<Keeps, string> = {
  ask: 'At the end you choose if it stays.',
  always: 'It stays in your Library.',
  never: 'At the end it’s gone.',
}
type How = 'signs' | 'listens' | 'types'
export function Opening() {
  const engine = useEngine(),
    page = useRef<HTMLElement>(null),
    { knowsTalks, keeps } = useWays(),
    hasCamera = useCamera().yes,
    left = useSecondsLeft(),
    isSpent = isUsedUp(left),
    canSign = hasCamera && !isSpent,
    name = useMe().data?.person?.name,
    [asks, setAsks] = useState<{ how: How; says?: string }>()
  useUnderBlack(page)

  function starts(how: How, says?: string) {
    stopPlayed()
    engine.room.start({ isOnlyHeard: how === 'listens', isSigned: how === 'signs' && !isSpent })
    if (says) engine.room.tells(says)
    else if (how === 'types') engine.stage.types(true)
  }
  const begins = (how: How, says?: string) => (knowsTalks ? starts(how, says) : setAsks({ how, ...(says && { says }) }))
  return (
    <section className="talk-page talk-opening" ref={page}>
      <div className="talk-begin">
        <div className="talk-way" aria-hidden>
          <Face name={name || 'You'} />
          <svg viewBox="0 0 120 40">
            <path d="M2 20q7-22 14 0t14 0 14 0 14 0 14 0 14 0 14 0 14 0" />
          </svg>
          <span>
            <User size={34} strokeWidth={1.8} />
          </span>
        </div>
        <h1>They’re here with you.</h1>
        <p>You {canSign ? 'sign' : 'type'}, and they hear it. They talk, and you see it signed.</p>
        <Begins
          Icon={Hand}
          says="Start"
          more={`${canSign ? 'Sign' : 'Type'}, or let them talk.`}
          does={() => begins('signs')}
        />
        <Begins
          Icon={Ear}
          says="What are they saying?"
          more="You only watch. Your camera stays off."
          does={() => begins('listens')}
        />
        <p className="talk-know">
          What’s said is written down. {STAYS[keeps]} I keep no video.
          <br />
          The signer is made by a computer. Nobody is watching you.
        </p>
      </div>
      {!canSign && (
        <TypeInstead
          // When the signing is used up, a camera wouldn't help.
          {...(isSpent ? { back: left?.until ?? '' } : { turnsOn: () => toSign(engine, () => {}) })}
          says={(words) => begins('types', words)}
        />
      )}
      <footer className="talk-rounds">
        <Round Icon={Keyboard} says="Type" does={() => begins('types')} />
      </footer>
      {asks && (
        <MayIHear
          close={() => setAsks(undefined)}
          yes={() => {
            engine.me.setWays({ knowsTalks: true })
            setAsks(undefined)
            starts(asks.how, asks.says)
          }}
        />
      )}
    </section>
  )
}

const Begins = ({ Icon, says, more, does }: { Icon: LucideIcon; says: string; more: string; does: () => void }) => (
  <button type="button" className="talk-begins" onClick={does}>
    <Icon size={28} strokeWidth={1.8} aria-hidden />
    <span>
      <b>{says}</b>
      <small>{more}</small>
    </span>
  </button>
)

/** Whoever hasn't said yes to the camera types, and turning it on is one press away. `back`: nobody can be read until then. */
function TypeInstead({ turnsOn, back, says }: { turnsOn?: () => void; back?: string; says: (words: string) => void }) {
  const [words, setWords] = useState('')
  return (
    <div className="talk-no-camera">
      <span aria-hidden>{back ? <DayLeaf when={back} /> : <VideoOff size={42} strokeWidth={1.8} />}</span>
      <div>
        {turnsOn ? (
          <>
            <b>Your camera is off.</b>
            <Button look="plain" onClick={turnsOn}>
              Turn it on
            </Button>
          </>
        ) : (
          <b>{back ? `My signing is back ${whichDay(back)}.` : 'My signing is used up for now.'}</b>
        )}
      </div>
      <form
        onSubmit={(sent) => {
          sent.preventDefault()
          if (words.trim()) says(words.trim())
        }}
      >
        <input
          aria-label="Type, and I’ll say it"
          placeholder="Type, and I’ll say it"
          value={words}
          autoComplete="off"
          enterKeyHint="send"
          onChange={(typed) => setWords(typed.target.value)}
        />
      </form>
    </div>
  )
}
