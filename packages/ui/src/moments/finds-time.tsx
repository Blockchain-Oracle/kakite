// “When can I have lunch with Maya next week?”: up to three days that are free, as leaves of a calendar. The one they pick becomes the question to her, and that waits for their yes like everything else. Rules in core find the times and the words, so nobody has to think.
import { dayOfTime, freeThen } from '@kakite/core/day/beside-time'
import { partlySays } from '@kakite/core/day/answer'
import { timesFor, type FreeTime } from '@kakite/core/day/find-times'
import { thenRange } from '@kakite/core/day/range'
import { clockOf } from '@kakite/core/day/says'
import {
  aboutOf,
  asksFor,
  asksWhich,
  freeTimesSay,
  letChoose,
  noTimeSays,
  saysLetChoose,
  timeSays,
} from '@kakite/core/day/together'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import type { Writes } from '@kakite/core/kept/writes'
import { firstName } from '@kakite/core/memory/who'
import { pressedBy } from '@kakite/core/sentence/pressed-by'
import { use, useState } from 'react'
import type { TimesLooks } from '../engine/days.ts'
import { begin } from '../engine/jobs.ts'
import { zoneHere } from '../engine/told-here.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useKnowsDay } from '../use/day-of.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { useLogoOf } from '../use/things.ts'
import { AsksThem } from './asks-them.tsx'
import { useBegins } from './begins.ts'
import { FreeDays } from './free-days.tsx'
import { Wrong } from './inbox-wrong.tsx'
import { Line } from './line.tsx'
import { Looking } from './looking.tsx'

const NOTHING_MS = 6_000

type Its = {
  its: TimesLooks
  /** How they asked for it. */ words: string
  /** The question is on its way. If they put this away, it comes back by itself. */ begun?: (job: string) => void
  done: () => void
}
export function FindsTime({ its: first, words, begun, done }: Its) {
  const engine = useEngine(),
    [{ its, asked }, look] = useState({ its: first, asked: words }),
    [picked, setPicked] = useState<Writes>(),
    { now: begunNow, start, leave } = useBegins(begun),
    now = useStore(its.now),
    knowsDay = useKnowsDay(),
    onPaper = use(AnswerOnPaper),
    zone = zoneHere(),
    { places, found } = now,
    { who, what, range } = its,
    logo = useLogoOf(who.body.at),
    name = firstName(who.words),
    here = { now: its.askedAt, zone },
    wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    partly = places.filter(({ is }) => is === 'partly'),
    isSure = !wrong.length && !partly.length,
    isLooking = places.some(({ is }) => is === 'looks'),
    times = isLooking || wrong.length === places.length ? [] : timesFor(what, range, found, here)

  const asks = (writes: Writes) => {
      setPicked(writes)
      void start(() => begin(engine, words, { writes }))
    },
    about = aboutOf(what),
    pick = ({ from, until }: FreeTime) => {
      knowsDay(dayOfTime({ from }, zone), now, its.askedAt)
      asks({
        to: who.id,
        words: asksFor(what, from, here),
        about,
        time: { from: new Date(from).toISOString(), until: new Date(until).toISOString() },
      })
    },
    letThem =
      times.length > 1
        ? () =>
            asks({
              to: who.id,
              words: asksWhich(
                what,
                times.map(({ from }) => from),
                range,
                here,
              ),
              about,
            })
        : undefined,
    called = times.map(({ from }) => timeSays(from, here)),
    /** Their words name one of the days, or leave it to whoever is asked. */
    picks = (said: string) => {
      const at = pressedBy(said, { buttons: called, isAsked: 'which' })
      if (at !== undefined) return () => pick(times[at]!)
      return letThem && saysLetChoose(said, name) ? letThem : undefined
    },
    heard = (said: string) => {
      const close = leavesLetter(said) === 'close',
        next = close ? undefined : thenRange(said, { now: Date.now(), zone }),
        does = close ? done : next ? undefined : picks(said)
      if (next)
        look({
          its: engine.days.times(
            what,
            who,
            next,
            places.map(({ at }) => at),
          ),
          asked: said,
        })
      else if (!does) return undefined
      does?.()
      return ''
    }

  if (picked)
    return (
      <AsksThem
        key={picked.words}
        writes={picked}
        name={who.words}
        logo={logo}
        now={begunNow}
        day={{ events: found, here: { ...here, isSure } }}
        again={() => asks(picked)}
        stop={() => {
          leave()
          setPicked(undefined)
        }}
        other={(said) => {
          const does = picks(said)
          does?.()
          return does && ''
        }}
        done={done}
      />
    )
  if (isLooking) return <Looking words={asked} places={places} done={done} />
  // None of them answered, so there's nothing to say about those days.
  if (wrong.length === places.length)
    return wrong.map((place, i) => (
      <Wrong key={place.at} place={place} again={its.again} isBeside={i > 0} gone={done} />
    ))
  const more = (
    <>
      {partly.length > 0 && <p className="day-partly">{partlySays(partly.map(({ label }) => label))}</p>}
      {wrong.map((place) => (
        <Wrong key={place.at} place={place} again={its.again} isBeside />
      ))}
    </>
  )
  if (!times.length)
    return (
      <div className="inbox-nothing">
        <Line
          key={range.from}
          says={noTimeSays(what, range, here)}
          {...(onPaper || wrong.length ? { stays: 'waits' as const } : { lasts: NOTHING_MS })}
          gone={done}
        />
        {more}
      </div>
    )
  return (
    <FreeDays
      key={range.from}
      name={who.words}
      logo={logo}
      small={freeThen(isSure)}
      told={freeTimesSay(
        times.map(({ from }) => from),
        here,
      )}
      days={times.map((time, i) => ({
        day: time.day,
        says: called[i]!,
        hour: clockOf(time.from, zone),
        does: () => pick(time),
      }))}
      choose={letThem && { says: letChoose(name), does: letThem }}
      heard={heard}
      done={done}
    >
      {more}
    </FreeDays>
  )
}
