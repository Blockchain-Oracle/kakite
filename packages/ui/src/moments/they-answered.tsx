// "Sunday. All three can." Everybody they asked has answered: what comes of it, and under it each of them with their own words. What's said on top is a rule's, and only what's certain. Their words are read from those apps as it opens, and never kept.
import { isCalendar } from '@kakite/core/day/event'
import { usable } from '@kakite/core/apps/app'
import { asFault } from '@kakite/core/faults'
import { answerTo, hasAnswered, isWhole, namesIn } from '@kakite/core/inbox/round'
import { togetherIn } from '@kakite/core/inbox/their-answers'
import { letterCalled } from '@kakite/core/inbox/which-letter'
import { keyOf, type Thread } from '@kakite/core/inbox/thread'
import { asksToPut, putsOf, type Puts } from '@kakite/core/kept/puts'
import { inSentence } from '@kakite/core/day/says'
import { agoOf, momentOf } from '@kakite/core/when'
import { useEffect, useEffectEvent, useState } from 'react'
import { begin } from '../engine/jobs.ts'
import type { Looks } from '../engine/looks.ts'
import { zoneHere } from '../engine/told-here.ts'
import { useShape } from '../frame/shape-context.ts'
import { PersonMark } from '../parts/app-mark.tsx'
import { apart } from '../parts/face.tsx'
import { Thing } from '../parts/thing.tsx'
import { toRead, usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useEverybodyAnswered, useReadsAnswers, useRounds, type MyRound } from '../use/rounds.ts'
import { useStore } from '../use/store.ts'
import { useThings, useToCards } from '../use/things.ts'
import { useStandHere } from './begins.ts'
import { Wrong } from './inbox-wrong.tsx'
import { JobIn } from './job.tsx'
import { Line, undoes } from './line.tsx'
import { TheirLetter } from './their-letter.tsx'
import { ToldCard } from './told-card.tsx'

/** Afterwards it lies on Home for a day. */
const TOLD_MS = 20_000

/** It has no place of its own: it comes where Kakite answers, once nothing else stands there. */
export function EverybodyAnswered({ isBusy, close }: { isBusy: boolean; close: () => void }) {
  const { say } = useShape()
  useEverybodyAnswered(isBusy, (round, its) => say(<TheyAnswered round={round} its={its} close={close} />))
  return null
}

const cameOf = ({ asked }: MyRound) => asked.map(({ awaits }) => awaits?.came ?? '').join()
type Shows = { is: 'answers' } | { is: 'put'; puts: Puts; job?: string; why?: string } | { is: 'stopped' }

/** `its`: what has been read already. Without it they've opened this themselves, and maybe before everybody has answered. */
export function TheyAnswered({ round: first, its, close }: { round: MyRound; its?: Looks<Thread>; close: () => void }) {
  const engine = useEngine(),
    toCards = useToCards(),
    round = useRounds().find(({ id }) => id === first.id) ?? first,
    [shows, setShows] = useState<Shows>({ is: 'answers' }),
    came = cameOf(round),
    [{ group }] = round.asked as [MyRound['asked'][0]],
    goes = (is: 'over' | 'on') =>
      void toCards({ do: 'round', ids: first.asked.map(({ id }) => id), is }).catch(() => {})
  useStandHere(group ?? '')
  const puts = (what: Puts) => {
    setShows({ is: 'put', puts: what })
    void begin(engine, asksToPut(what), { puts: what }).then(
      (job) => setShows({ is: 'put', puts: what, job }),
      (error: unknown) => setShows({ is: 'put', puts: what, why: asFault(error).says }),
    )
  }
  if (shows.is === 'stopped')
    return (
      <Line
        done
        says={isWhole(first) ? 'Put away.' : 'I don’t wait for them any more.'}
        acts={[
          undoes(() => {
            goes('on')
            setShows({ is: 'answers' })
          }),
        ]}
        gone={close}
      />
    )
  if (shows.is === 'put' && shows.why)
    return <Line says={shows.why} stays="waits" again={() => puts(shows.puts)} gone={close} />
  if (shows.is === 'put' && shows.job) return <IsIn job={shows.job} over={() => goes('over')} done={close} />
  return (
    <Answers
      // Somebody else answers while it lies open, and that's read then too.
      key={came}
      round={round}
      its={came === cameOf(first) ? its : undefined}
      isOpened={!its}
      puts={puts}
      isBusy={shows.is === 'put'}
      stop={() => {
        goes('over')
        setShows({ is: 'stopped' })
      }}
      close={close}
    />
  )
}

function Answers({
  round,
  its,
  isOpened,
  puts,
  isBusy,
  stop,
  close,
}: {
  round: MyRound
  its: Looks<Thread> | undefined
  isOpened: boolean
  puts: (what: Puts) => void
  isBusy: boolean
  stop: () => void
  close: () => void
}) {
  const { say } = useShape(),
    { inbox } = useEngine(),
    { apps } = useThings(),
    reads = useReadsAnswers(),
    [all] = useState(() => its ?? reads(round)),
    { places, found } = useStore(all.now),
    [day, setDay] = useState<string>(),
    [open, setOpen] = useState<string>(),
    [now] = useState(() => Date.now())
  const names = namesIn(round),
    colours = apart(names),
    each = round.asked.map((card, i) => {
      const thread = found.find(({ at, id }) => at === card.awaits?.at && id === card.awaits.thread)
      return {
        card,
        thread,
        name: names[i]!,
        hasAnswered: hasAnswered(card),
        said: thread && answerTo(thread.said, Date.parse(card.stoodAt)),
      }
    }),
    { says, put, instead } = togetherIn(
      { words: round.words, at: round.asked[0]!.stoodAt },
      each,
      { now, zone: zoneHere() },
      day,
    ),
    wrong = places.find(({ is }) => is === 'silent' || is === 'out'),
    hasCalendar = apps.some((one) => isCalendar(one.app) && usable(one) && one.may.mine !== 'never'),
    isAll = isWhole(round),
    words = each.map(({ said }) => said?.map((one) => one.words).join('\n') ?? '')
  usePasses(isOpened || open ? undefined : Math.max(TOLD_MS, toRead(`${says}${words.join('')}`)), close)
  const thread = found.find((one) => keyOf(one) === open)
  if (thread)
    return (
      <TheirLetter
        key={open}
        thread={thread}
        others={found}
        pick={(at) => setOpen(keyOf(found[at]!))}
        back={() => setOpen(undefined)}
        wasRead={inbox.wasRead}
        begun={undefined}
        look={(job) => say(<JobIn key={job} id={job} done={close} />)}
        done={close}
      />
    )
  return (
    <ToldCard
      title={says}
      isBusy={isBusy}
      close={isOpened && isAll ? stop : close}
      bin={isOpened && isAll ? 'Put it away' : undefined}
      answers={[
        ...(put && hasCalendar
          ? [{ says: 'Put it in my calendar', does: () => puts(putsOf(put.title, put.asked)), isMain: true }]
          : []),
        ...(instead ? [{ says: `${weekdayOf(instead)} instead`, does: () => setDay(instead) }] : []),
        ...(isAll ? [] : [{ says: 'Stop waiting', does: stop }]),
      ]}
      front={{
        // "Tell them Sunday at seven": whoever was asked back then.
        ...(round.asked[0]!.group && { job: round.asked[0]!.group }),
        heard(said) {
          const at = letterCalled(said, found)
          if (at === undefined) return undefined
          setOpen(keyOf(found[at]!))
          return ''
        },
      }}
    >
      <div className="they-said">
        {each.map(({ card, thread: letter, name, hasAnswered: isThere }, i) => (
          <Thing
            key={card.id}
            picture={<PersonMark name={name} logo={card.logo} colour={colours[i]} />}
            says={name}
            small={words[i] || (isThere ? `Answered, ${inSentence(agoOf(card.awaits!.came!, now))}` : 'No answer yet')}
            opens={letter && (() => setOpen(keyOf(letter)))}
          />
        ))}
      </div>
      {wrong && <Wrong place={wrong} again={all.again} isBeside />}
    </ToldCard>
  )
}
const weekdayOf = (day: string) => momentOf(day).toLocaleDateString(undefined, { weekday: 'long' })

/** It's in there, so nobody has to find their answers on Home any more. */
function IsIn({ job, over, done }: { job: string; over: () => void; done: () => void }) {
  const isIn = useThings()
      .jobOf(job)
      ?.steps.some(({ stands }) => stands === 'done'),
    ends = useEffectEvent(over)
  useEffect(() => {
    if (isIn) ends()
  }, [isIn])
  return <JobIn id={job} done={done} />
}
