// In person. Somebody is in front of you: you sign, and they hear it. They talk, and you see it signed. Nobody listens before you press Start.
import { addressOf } from '@kakite/core/places'
import { wasSaid, ABOVE, lastOfTheirs } from '@kakite/core/talk/what-stands'
import type { Talk } from '@kakite/core/talk/talk'
import { useEffect, useRef, type CSSProperties } from 'react'
import { useWhere } from '../../parts/which-window.tsx'
import { KeepWords } from '../../stage/after.tsx'
import { Chips } from '../../stage/chips.tsx'
import { PageFoot } from '../../stage/foot.tsx'
import { Laid } from '../../stage/laid.tsx'
import { Missed } from '../../stage/missed.tsx'
import { useUnderBlack } from '../../stage/on-page.ts'
import { useOnStage } from '../../stage/on-stage.ts'
import { People } from '../../stage/people.tsx'
import { useLeft } from '../../use/me.ts'
import { useEngine } from '../../use/provider.tsx'
import { useInPerson, useIsOver } from '../../use/room.ts'
import { useAfters } from '../../use/talks.ts'
import { Phrases } from '../phrases.tsx'
import { Plays } from '../plays.tsx'
import { Opening } from './opening.tsx'

export function InPerson() {
  const left = useLeft(),
    { stage } = useEngine(),
    {
      inside: [what, shows = ''],
      go,
    } = useWhere()
  // "Show them how to sign thank you", or "They type here", asked for in another place.
  useEffect(() => {
    if (what === 'show') stage.teaches(shows)
    else if (what === 'write') stage.theyType(true)
    else return
    go(addressOf('in-person'))
  }, [what, shows, go, stage])
  if (what === 'phrases') return <Phrases key={left} />
  if (what === 'plays') return <Plays key={left} />
  return <Here />
}

function Here() {
  const { talk } = useInPerson(),
    isOver = useIsOver(talk),
    after = useAfters().find((one) => one.talk === talk),
    isAsked = after?.is === 'asked'
  // What was said stays there until they've said what becomes of it.
  if (!talk || (isOver && !isAsked)) return <Opening />
  return (
    <>
      <Going talk={talk} isOver={isOver} />
      {isAsked && <KeepWords after={after} />}
    </>
  )
}

/** As many of the last sentences as can be looked through at once. */
const LAST = 3
function Going({ talk, isOver }: { talk: Talk; isOver: boolean }) {
  const page = useRef<HTMLElement>(null),
    under = useUnderBlack(page),
    on = useOnStage(talk),
    { now, stands, seats, isNaming } = on,
    last = lastOfTheirs(now.lines),
    // What stands in the black isn't there a second time. When it's over, the black is gone.
    beside = stands.is === 'theirs' ? stands.lines : ABOVE.includes(stands.is) && last ? [last] : [],
    yours = stands.is === 'said' || stands.is === 'yours' ? stands.line : undefined,
    laid = wasSaid(now.lines, isOver ? [] : beside)
      .filter(({ line }) => isOver || line !== yours)
      .slice(0, LAST)
  return (
    <section className="talk-page" ref={page} style={{ '--under': `${under}px` } as CSSProperties}>
      {(seats.length > 0 || isNaming) && <People on={on} />}
      <div className="talk-middle">{now.missed ? <Missed on={on} /> : <Laid talk={talk} now={now} laid={laid} />}</div>
      {!now.missed && !isNaming && <Chips on={on} />}
      <PageFoot on={on} />
    </section>
  )
}
