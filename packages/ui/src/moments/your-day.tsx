// “What do I have tomorrow?” “Am I free at four?” “What’s next?”: their own day as a strip, with the answer above it and the people under it. Core says all of it, so no AI is asked.
import { answerTo, partlySays, type Answer } from '@kakite/core/day/answer'
import { thenAsked } from '@kakite/core/day/asked'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import { use, useState, type ReactNode } from 'react'
import type { DayLooks } from '../engine/days.ts'
import { zoneHere } from '../engine/told-here.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useInFront } from '../frame/shape-context.ts'
import { DayStrip } from '../parts/day-strip.tsx'
import { Face } from '../parts/face.tsx'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { Wrong } from './inbox-wrong.tsx'
import { Line } from './line.tsx'
import { Looking } from './looking.tsx'
import { OwnSays } from './sign-it.tsx'

const A_LOOK_MS = 12_000,
  NOTHING_MS = 6_000

export function YourDay({ its: first, words, done }: { its: DayLooks; words: string; done: () => void }) {
  const engine = useEngine(),
    [{ its, asked }, look] = useState({ its: first, asked: words }),
    { places, found } = useStore(its.now),
    zone = zoneHere(),
    wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    partly = places.filter(({ is }) => is === 'partly')
  useInFront({
    said: () => undefined,
    heard: (said) => {
      if (leavesLetter(said) === 'close') return (done(), '')
      // “And on Friday?”
      const then = its.asks === 'next' ? undefined : thenAsked(said, its.when, { now: Date.now(), zone })
      if (!then) return undefined
      const where = places.map(({ at }) => at)
      look({ its: engine.days.look(its.asks, then, where), asked: said })
      return ''
    },
  })
  if (places.some(({ is }) => is === 'looks')) return <Looking words={asked} places={places} done={done} />
  // None of them answered, so there's nothing to say about that day.
  if (wrong.length === places.length)
    return wrong.map((place, i) => (
      <Wrong key={place.at} place={place} again={its.again} isBeside={i > 0} gone={done} />
    ))
  const isSure = !wrong.length && !partly.length,
    answer = answerTo(its.asks, its.when, found, { now: its.askedAt, zone, isSure }),
    more = (
      <>
        {partly.length > 0 && <p className="day-partly">{partlySays(partly.map(({ label }) => label))}</p>}
        {wrong.map((place) => (
          <Wrong key={place.at} place={place} again={its.again} isBeside />
        ))}
      </>
    )
  if (answer)
    return (
      <OneDay answer={answer} app={places[0]?.app} done={done}>
        {more}
      </OneDay>
    )
  return (
    <div className="inbox-nothing">
      <Line says="Nothing in the next two weeks." lasts={NOTHING_MS} gone={done} />
      {more}
    </div>
  )
}

function OneDay({
  answer: { says, about, strip, isFree, rows, told },
  app,
  done,
  children,
}: {
  answer: Answer
  app: string | undefined
  done: () => void
  children?: ReactNode
}) {
  const onPaper = use(AnswerOnPaper)
  usePasses(onPaper ? undefined : A_LOOK_MS, done)
  return (
    <div className="reply hangs">
      <article className="letter approval day-card" role="status">
        {says && <h4 dir="auto">{says}</h4>}
        <OwnSays words={says ?? about} />
        <DayStrip strip={strip} says={about} told={told} app={app} isFree={isFree} />
        {rows.length > 0 && (
          <ul className="day-rows">
            {rows.map(({ key, face, hour, says: what, small, isInStrip }) => (
              <li key={key} data-in-strip={isInStrip ? '' : undefined}>
                {face ? <Face name={face} /> : <span className="day-hour">{hour}</span>}
                <span className="day-what">
                  <b dir="auto">{what}</b>
                  {small && <small dir="auto">{small}</small>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {children}
      </article>
    </div>
  )
}
