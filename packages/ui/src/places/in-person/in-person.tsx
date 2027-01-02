// In person. Somebody is in front of you: you sign, and they hear it. They talk, and somebody signs it to you. Nobody listens before you press Start.
import { addressOf } from '@kakite/core/places'
import { wasSaid, ABOVE, lastOfTheirs } from '@kakite/core/talk/what-stands'
import type { Talk } from '@kakite/core/talk/talk'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Lesson } from '../../frame/lesson.tsx'
import { useWhere } from '../../parts/which-window.tsx'
import { KeepWords } from '../../stage/after.tsx'
import { PageFoot } from '../../stage/foot.tsx'
import { Laid } from '../../stage/laid.tsx'
import { Missed } from '../../stage/missed.tsx'
import { useUnderBlack } from '../../stage/on-page.ts'
import { useOnStage } from '../../stage/on-stage.ts'
import { People } from '../../stage/people.tsx'
import { useLeft } from '../../use/me.ts'
import { lesson } from '../../use/phrases.ts'
import { useEngine } from '../../use/provider.tsx'
import { useIsOver, useTalk } from '../../use/room.ts'
import { useStore } from '../../use/store.ts'
import { useAfters } from '../../use/talks.ts'
import { Phrases } from '../phrases.tsx'
import { Plays } from '../plays.tsx'
import { Opening } from './opening.tsx'
import { TheyType } from './they-type.tsx'

export function InPerson() {
  const left = useLeft(),
    {
      inside: [what, shows = ''],
      go,
    } = useWhere()
  // "Show them how to sign thank you", asked for in another place.
  useEffect(() => {
    if (what !== 'show') return
    lesson.set(shows)
    go(addressOf('in-person'))
  }, [what, shows, go])
  if (what === 'phrases') return <Phrases key={left} />
  if (what === 'plays') return <Plays key={left} />
  return <Here theyWrite={what === 'write'} />
}

function Here({ theyWrite }: { theyWrite: boolean }) {
  const { talk } = useTalk(),
    isOver = useIsOver(talk),
    after = useAfters().find((one) => one.talk === talk),
    isAsked = after?.is === 'asked'
  // What was said stays there until they've said what becomes of it.
  if (!talk || (isOver && !isAsked)) return <Opening />
  return (
    <>
      <Going talk={talk} theyWrite={theyWrite} isOver={isOver} />
      {isAsked && <KeepWords after={after} />}
    </>
  )
}

/** As many of the last sentences as can be looked through at once. */
const LAST = 3
function Going({ talk, theyWrite, isOver }: { talk: Talk; theyWrite: boolean; isOver: boolean }) {
  const engine = useEngine(),
    page = useRef<HTMLElement>(null),
    under = useUnderBlack(page),
    on = useOnStage(talk),
    { now, stands, seats, isNaming } = on,
    shows = useStore(lesson),
    [theyType, setTheyType] = useState(theyWrite),
    last = lastOfTheirs(now.lines),
    // What stands in the black isn't there a second time. When it's over, the black is gone.
    beside = stands.is === 'theirs' ? stands.lines : ABOVE.includes(stands.is) && last ? [last] : [],
    yours = stands.is === 'said' || stands.is === 'yours' ? stands.line : undefined,
    laid = wasSaid(now.lines, isOver ? [] : beside)
      .filter(({ line }) => isOver || line !== yours)
      .slice(0, LAST),
    // Nobody can be asked who can't be heard, and nobody is who doesn't talk to you.
    canAsk = !now.deaf && !(on.isOnlyHeard && !on.hands) && !seats.some(({ name }) => name)
  return (
    <section className="talk-page" ref={page} style={{ '--under': `${under}px` } as CSSProperties}>
      {(seats.length > 0 || isNaming) && <People on={on} />}
      <div className="talk-middle">
        {shows !== undefined ? (
          <Lesson talk={talk} signer={now.signer} words={shows} isFlat={false} />
        ) : now.missed ? (
          <Missed on={on} />
        ) : (
          <Laid talk={talk} now={now} laid={laid} />
        )}
        {theyType && <TheyType talk={talk} close={() => setTheyType(false)} />}
      </div>
      {!now.missed && !isNaming && shows === undefined && (
        <div className="talk-chips">
          {canAsk && (
            <button type="button" onClick={() => engine.table.asksForNames(talk)}>
              Ask for their names
            </button>
          )}
          <button type="button" aria-pressed={now.isForgetting} onClick={() => talk.forget(!now.isForgetting)}>
            {now.isForgetting ? 'Write it down again' : 'Write nothing down'}
          </button>
        </div>
      )}
      <PageFoot on={on} />
    </section>
  )
}
