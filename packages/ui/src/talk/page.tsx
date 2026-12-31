// In person. Somebody is in front of you, and nobody presses anything: they talk, and you see it signed. You sign, and they hear it.
import { addressOf } from '@kakite/core/places'
import { useEffect } from 'react'
import { useAfters } from '../use/talks.ts'
import { lesson } from '../use/phrases.ts'
import { stopPlayed } from '../data/played.ts'
import { isBegun } from '../engine/room.ts'
import { useIsOver, useNow, useTalk, useTalks } from '../use/room.ts'
import type { Talk as Talking } from '@kakite/core/talk/talk'
import { useWhere } from '../parts/which-window.tsx'
import { Phrases } from '../places/phrases.tsx'
import { Plays } from '../places/plays.tsx'
import { FirstTime } from './first-time.tsx'
import { KeepWords } from './keep.tsx'
import { Stage } from './stage.tsx'
import { useEngine } from '../use/provider.tsx'
import { useLeft } from '../use/me.ts'

export function Talk() {
  const { knows } = useTalks(),
    left = useLeft(),
    { inside, go } = useWhere(),
    [what, shows = ''] = inside
  // "Show them how to sign thank you", asked for in another place.
  useEffect(() => {
    if (what !== 'show') return
    lesson.set(shows)
    go(addressOf('in-person'))
  }, [what, shows, go])
  if (what === 'phrases') return <Phrases key={left} />
  if (what === 'plays') return <Plays key={left} />
  if (!knows) return <BeforeIt />
  return <Here theyWrite={what === 'write'} />
}

/** The page is there already, and nobody listens yet. */
const BeforeIt = () => (
  <section className="talk-desk" data-opening="">
    <div className="opening">
      <h1>I’m listening.</h1>
    </div>
    <div className="talk-board">
      <div className="hello" inert>
        <small>They hear this</small>
      </div>
    </div>
    <FirstTime />
  </section>
)

function Here({ theyWrite }: { theyWrite: boolean }) {
  const engine = useEngine(),
    { talk } = useTalk(),
    isOver = useIsOver(talk),
    after = useAfters().find((one) => one.talk === talk),
    isAsked = after?.is === 'asked'
  // It listens as soon as the page is there, and again once they've said what becomes of the last one.
  useEffect(() => {
    // Nobody was there any more, so nobody is listened to until they say so.
    if (isAsked || (isOver && talk?.now.isAlone)) return
    stopPlayed()
    engine.room.start()
  }, [engine, isAsked, talk, isOver])
  useEffect(() => engine.room.leavesUnbegun, [engine])
  if (!talk) return null
  return (
    <>
      <OnStage talk={talk} theyWrite={theyWrite} />
      {after && isAsked && <KeepWords after={after} />}
    </>
  )
}
function OnStage({ talk, theyWrite }: { talk: Talking; theyWrite: boolean }) {
  return (
    <Stage
      talk={talk}
      isBegun={isBegun(useNow(talk))}
      theyWrite={theyWrite}
      end={() => {
        lesson.set(undefined)
        talk.end()
      }}
    />
  )
}
