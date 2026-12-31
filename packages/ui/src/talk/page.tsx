// Talk. Somebody is in front of you, and nobody presses anything: they talk, and you see it signed. You sign, and they hear it.
import { addressOf } from '@kakite/core/places'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useAfters } from '../data/kept-talks.ts'
import { lesson } from '../data/phrases.ts'
import { stopPlayed } from '../data/played.ts'
import { isBegun, leavesUnbegun, startTalk, useIsOver, useNow, useTalk, useTalks } from '../data/talk.ts'
import type { Talk as Talking } from '@kakite/core/talk/talk'
import { useLeft } from '../data/me.ts'
import { useWhere } from '../parts/which-window.tsx'
import { LinkTalk } from '../places/link-talk.tsx'
import { Phrases } from '../places/phrases.tsx'
import { Plays } from '../places/plays.tsx'
import { FirstTime } from './first-time.tsx'
import { KeepWords } from './keep.tsx'
import { Stage } from './stage.tsx'
import { Tabs } from './tabs.tsx'

export function Talk() {
  const { knows } = useTalks(),
    left = useLeft(),
    { inside, go } = useWhere(),
    [what, shows = ''] = inside
  // "Show them how to sign thank you", asked for in another place.
  useEffect(() => {
    if (what !== 'show') return
    lesson.set(shows)
    go(addressOf('talk'))
  }, [what, shows, go])
  if (what === 'phrases') return <Phrases key={left} />
  if (what === 'plays') return <Plays key={left} />
  if (!knows) return <BeforeIt />
  return what === 'link' ? <LinkTalk /> : <Here theyWrite={what === 'write'} />
}

/** The page is there already, and nobody listens yet. */
const BeforeIt = () => (
  <section className="talk-desk" data-opening="">
    <Tabs now="here" />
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
  const client = useQueryClient(),
    { talk } = useTalk(),
    isOver = useIsOver(talk),
    after = useAfters().find((one) => one.talk === talk),
    isAsked = after?.is === 'asked'
  // It listens as soon as the page is there, and again once they've said what becomes of the last one.
  useEffect(() => {
    // Nobody was there any more, so nobody is listened to until they say so.
    if (isAsked || (isOver && talk?.now.isAlone)) return
    stopPlayed()
    startTalk(client)
  }, [client, isAsked, talk, isOver])
  useEffect(() => leavesUnbegun, [])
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
      tabs={<Tabs now="here" />}
      isBegun={isBegun(useNow(talk))}
      theyWrite={theyWrite}
      end={() => {
        lesson.set(undefined)
        talk.end()
      }}
    />
  )
}
