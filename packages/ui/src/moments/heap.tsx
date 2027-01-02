// “Put all the adverts away.”: how many there are, from whom, and the newest three. One press puts them away, and the arrow brings back exactly those. Nothing is deleted, and nobody has to think about it.
import { together, saysHeap, saysNoHeap, type Heap as OneHeap } from '@kakite/core/inbox/heap'
import { answersHeap, tellsHeap } from '@kakite/core/inbox/answers-heap'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import { isWorking, type Job } from '@kakite/core/kept/job'
import { useState } from 'react'
import { begin, toJobs } from '../engine/jobs.ts'
import type { HeapLooks } from '../engine/inbox.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Senders } from '../parts/senders.tsx'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { useThings } from '../use/things.ts'
import { useBegins } from './begins.ts'
import { Wrong } from './inbox-wrong.tsx'
import { Line, undoes } from './line.tsx'
import { Looking } from './looking.tsx'
import { ToldCard } from './told-card.tsx'

const A_LOOK_MS = 30_000,
  NOTHING_MS = 6_000

type Its = {
  its: HeapLooks
  /** How they asked for it. */ words: string
  /** It's on its way. If they put this aside, it comes back by itself. */ begun?: (job: string) => void
  done: () => void
}
export function Heap({ its, words, begun, done }: Its) {
  const engine = useEngine(),
    { apps } = useThings(),
    { places, found } = useStore(its.now),
    { now, start } = useBegins(begun),
    [isBack, setIsBack] = useState(false),
    wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    lies = found.filter(({ many }) => many),
    mayNot = lies.filter(({ at }) => apps.find(({ id }) => id === at)?.may.mine === 'never'),
    all = lies.filter((one) => !mayNot.includes(one)),
    nameOf = (one: OneHeap) => places.find(({ at }) => at === one.at)?.name ?? '',
    puts = () =>
      void start(() =>
        begin(engine, words, {
          sweeps: {
            ...(its.from && { from: its.from }),
            at: all.map(({ at }) => at),
            before: together(all).before,
          },
        }),
      )
  if (now?.why) return <Line says={now.why} stays="waits" again={puts} gone={done} />
  if (now?.its && (isBack || !now.isBusy)) return <CameOf job={now.its} takesBack={setIsBack} done={done} />
  if (places.some(({ is }) => is === 'looks')) return <Looking words={words} places={places} done={done} />
  if (!all.length) {
    const [first] = places,
      fine = places.filter((one) => !wrong.includes(one)).map(({ label }) => label),
      says = mayNot.length
        ? `You said I may never change anything in ${nameOf(mayNot[0]!)}.`
        : fine.length
          ? saysNoHeap(its.from, fine)
          : undefined
    return (
      <div className="inbox-nothing">
        {says && (
          <Line
            says={says}
            small={mayNot.length ? 'You can change that under Apps.' : undefined}
            logo={first && <AppMark small app={first.app} name={first.name} />}
            lasts={NOTHING_MS}
            gone={done}
          />
        )}
        {wrong.map((place, i) => (
          <Wrong
            key={place.at}
            place={place}
            again={its.again}
            isBeside={Boolean(says) || i > 0}
            gone={says ? undefined : done}
          />
        ))}
      </div>
    )
  }
  return (
    <TheHeap
      words={words}
      its={its}
      all={all}
      wrong={wrong}
      labels={all.map(({ at }) => places.find((place) => place.at === at)?.label ?? '')}
      isBusy={Boolean(now)}
      puts={puts}
      done={done}
    />
  )
}

function TheHeap({
  its,
  words,
  all,
  wrong,
  labels,
  isBusy,
  puts,
  done,
}: {
  its: HeapLooks
  words: string
  all: readonly OneHeap[]
  wrong: Parameters<typeof Wrong>[0]['place'][]
  /** The mailboxes these lie in. It's only said when it's more than one. */ labels: readonly string[]
  isBusy: boolean
  puts: () => void
  done: () => void
}) {
  const heap = together(all),
    title = saysHeap(heap, its.from),
    heard = (said: string) => {
      const is = answersHeap(said) ?? (leavesLetter(said) === 'close' ? 'keep' : undefined)
      if (is === 'away') puts()
      else if (is) done()
      return is && ''
    }
  usePasses(isBusy ? undefined : A_LOOK_MS, done)
  return (
    <ToldCard
      title={title}
      {...(labels.length > 1 && { small: labels.join(', ') })}
      isBusy={isBusy}
      answers={
        isBusy
          ? [{ says: 'Putting them away', does: () => {}, isMain: true }]
          : [
              { says: 'Put away', does: puts, isMain: true },
              { says: 'Keep them', does: done },
            ]
      }
      front={isBusy ? {} : { heard, lies: { asked: words, said: tellsHeap(title) } }}
      close={done}
    >
      {heap.by.length > 1 && <Senders names={heap.by} isSome={Boolean(heap.isSome)} />}
      <ul className="newest">
        {heap.newest.map(({ by, about, at }) => (
          <li key={`${at} ${by} ${about}`}>
            {heap.by.length > 1 && <b dir="auto">{by}</b>}
            <span dir="auto">{about}</span>
          </li>
        ))}
      </ul>
      {wrong.map((place) => (
        <Wrong key={place.at} place={place} again={its.again} isBeside />
      ))}
    </ToldCard>
  )
}

/** What came of it, in the words our server has for it: how many went, or why they didn't. */
function CameOf({ job, takesBack, done }: { job: Job; takesBack: (is: boolean) => void; done: () => void }) {
  const engine = useEngine(),
    says = isWorking(job) ? 'Bringing them back.' : (job.says ?? 'They’re put away.'),
    canUndo = job.steps.some((step) => step.canUndo && step.stands === 'done'),
    acts = canUndo
      ? [
          undoes(() => {
            takesBack(true)
            void toJobs(engine, { do: 'undo', id: job.id }).catch(() => takesBack(false))
          }),
        ]
      : []
  return (
    <Line
      // Each of them stands there as long as it takes to read it.
      key={says}
      says={says}
      done={!job.again && !isWorking(job)}
      acts={acts}
      again={job.again ? () => void toJobs(engine, { do: 'go on', id: job.id }).catch(() => {}) : undefined}
      stays={job.again ? 'waits' : 'long'}
      gone={done}
    />
  )
}
