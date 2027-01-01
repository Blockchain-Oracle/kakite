// Something they asked for, from 'Thinking' to done: what it's doing now, what's done, its question, and Stop. The same in the black shape and as a page of its own.
import { isWaiting } from '@kakite/core/cards/card'
import { detailOf } from '@kakite/core/cards/says'
import {
  askedNow,
  fromOf,
  isOpen,
  newestOf,
  originOf,
  saidBefore,
  saysFrom,
  type Exchange,
  type Job,
} from '@kakite/core/kept/job'
import { bothOf } from '@kakite/core/kept/changed-since'
import type { MadeFile } from '@kakite/core/kept/file'
import { goesOnLater, jobLine, waitsForYes } from '@kakite/core/kept/job-line'
import { changingNow, madeNow, saysMissing } from '@kakite/core/kept/made'
import { answerApp } from '@kakite/core/kept/outcome'
import { X } from 'lucide-react'
import { lazy, Suspense, use, useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { CanOpen, itCanOpen } from './answer.tsx'
import { ChangedSince } from './changed-since.tsx'
import { MOST_BEFORE } from './job-page.tsx'
import { Foot, Parts, sayAfter } from './job-parts.tsx'
import { Choices, Presses, Steps } from './job-steps.tsx'
import { Changing, InTheBin, Made } from './made.tsx'
import { NotConnected } from './not-connected.tsx'
import { SignIt, SignsItself } from './sign-it.tsx'
import { useJobDoes } from './use-job.ts'
import { useTiles, Which } from './which.tsx'
import { AppMark } from '../parts/app-mark.tsx'
import { WhereFrom } from '../parts/from.tsx'
import { madeIn, Thumbs } from '../parts/made.tsx'
import { More } from '../parts/more.tsx'
import { Rows } from '../parts/rows.tsx'
import { Go, useIsNotch, useWhere } from '../parts/which-window.tsx'
import { begin } from '../engine/jobs.ts'
import { useEngine } from '../use/provider.tsx'
import { useThings } from '../use/things.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useShape } from '../frame/shape-context.ts'

/** Settings of every kind, and only few answers are about one. So they come when they're needed. */
const PartHere = lazy(() => import('../places/part-here.tsx'))
/** What it made or got out, when that isn't shown in its rows already. */
export const besideRows = (job: Job, all: Parameters<typeof madeIn>[1]) =>
  job.stands === 'going' || job.rows?.some(({ file }) => file) ? [] : madeIn(job, all)

/** What there's to say about it, big. While it goes on that's the step it's at. */
export const headOf = (job: Job) =>
  job.stands === 'going'
    ? newestOf(job).some((step) => !step.dropped)
      ? undefined
      : 'Thinking'
    : goesOnLater(job)
      ? jobLine(job)
      : job.stands === 'waits' || waitsForYes(job)
        ? (job.says ?? 'It waits for your yes')
        : jobLine(job)

/** The same to be signed: with every line of a list, and everything its question stands on. While it goes on there's nothing to sign. */
export const inLines = ({ rows = [], looked }: Pick<Exchange, 'rows' | 'looked'>) =>
  rows.map((row) => {
    const source = originOf(row, looked)
    return [row.what, row.who, source?.app, source?.account, row.when].filter(Boolean).join(', ')
  })
export const toSign = (job: Job) =>
  job.stands === 'going'
    ? undefined
    : [
        headOf(job),
        ...(job.question?.since ? bothOf(job.question.since).map(({ says, small }) => `${small}: ${says}`) : []),
        ...(job.question?.more ?? []).map(detailOf),
        ...inLines(job),
      ]
        .filter(Boolean)
        .join('\n') || undefined
/** Nothing goes on before they've said something. */
export const needsThem = (job: Job) => job.stands === 'asking' || waitsForYes(job)

/** So many answers it has given. The same words said twice are signed twice. */
export const turnOf = (job: Job) => `${job.id} ${job.talked?.length ?? 1}`
/** What's next to an answer: where it's from, and the part of Kakite it's about. */
export const fromHere = (job: Job) => (job.stands === 'done' ? fromOf(job, saidBefore(job)) : undefined)
export const ThePart = ({ job }: { job: Job }) =>
  job.part &&
  !isOpen(job) && (
    <Suspense>
      <PartHere id={job.part} />
    </Suspense>
  )

/** Cards that have opened by themselves. After that it's up to them. */
const opened = new Set<string>()

function AnswerHeading({ job, from }: { job: Job; from: ReturnType<typeof fromHere> }) {
  const one = answerApp(job, from)
  return one?.app ? (
    <header className="answer-head">
      <AppMark app={one.logo} name={one.app} />
      <span>
        <b dir="auto">{one.app}</b>
        <small dir="auto">{askedNow(job)}</small>
      </span>
    </header>
  ) : (
    <header className="asked" dir="auto">
      {askedNow(job)}
    </header>
  )
}

/** In the black shape. What they say next can be about this one. */
export function JobIn({
  children,
  ...props
}: {
  children?: ReactNode
  id: string
  asksFrom?: boolean
  done: () => void
}) {
  return (
    <>
      <JobAnswer {...props} />
      {children}
    </>
  )
}

function JobAnswer({
  id,
  asksFrom = false,
  done,
}: {
  id: string
  /** "How do you know?" */ asksFrom?: boolean
  done: () => void
}) {
  const { jobOf, cards, files } = useThings(),
    onPaper = use(AnswerOnPaper),
    { inView, say } = useShape(),
    { go, place } = useWhere(),
    isNotch = useIsNotch(),
    engine = useEngine(),
    job = jobOf(id),
    is = job?.id ?? id,
    does = useJobDoes({ id: is }),
    [binned, setBinned] = useState<MadeFile>()
  useEffect(() => inView(is), [is, inView])
  const tiles = useTiles(job ?? {}),
    putAway = () => {
      void does.stop()
      done()
    }
  // It's ready for their yes. That's something to look at, so it opens by itself, once.
  const made = job ? besideRows(job, files) : [],
    waiting = job && cards.find((card) => card.group === is && (isWaiting(card) || card.stands === 'unsure')),
    ready = job?.stands === 'going' ? undefined : waiting?.id,
    open = useEffectEvent(() => {
      if (!waiting || opened.has(waiting.id)) return
      opened.add(waiting.id)
      go(`/home/${waiting.id}`)
    })
  /** The words lie in a box right in front of them, and say all of it. So the shape is only the shape again, and "send" presses it there. */
  const isSeenThere = isNotch && Boolean(waiting?.here?.isSeen),
    look = useEffectEvent(async () => waiting && (await engine.box.liesThere(waiting))),
    goesOn = useEffectEvent((isThere: boolean | undefined) => {
      if (isThere) done()
      else if (ready) open()
    })
  useEffect(() => {
    let isOn = true
    if (isSeenThere) void look().then((isThere) => isOn && goesOn(isThere))
    else if (ready) open()
    return () => {
      isOn = false
    }
  }, [ready, isSeenThere])
  // It was asked for a moment ago, and the list doesn't have it yet.
  if (!job) return null
  const signs = (words: string) => (
    <SignsItself id={turnOf(job)} words={words} asks={needsThem(job) ? 'now' : true} isExact={needsThem(job)} />
  )
  if (tiles && job.stands === 'asking')
    return (
      <>
        {/* A question in pictures, and what waits for their yes, aren't signed by themselves: one they can see, and the other they said themselves. */}
        {job.question && <SignIt byRequest words={job.question.says} />}
        <Which job={job} of={tiles} busy={does.busy} pick={(one) => void does.say(one)} drop={putAway} />
      </>
    )
  const since = job.stands === 'asking' && job.question?.since
  if (since)
    return (
      <>
        {signs(toSign(job)!)}
        <ChangedSince since={since} does={does} done={done} />
      </>
    )
  if (job.needs?.for && job.stands === 'asking')
    return (
      <div className={onPaper ? undefined : 'reply hangs'}>
        <NotConnected needs={job.needs} message={job.needs.for} busy={does.busy} drop={putAway} />
      </div>
    )
  if (binned) return <InTheBin file={binned} back={() => setBinned(undefined)} over={done} />
  const isMade = madeNow(job, files),
    isChanging = changingNow(job, files)
  if (isMade)
    return (
      <>
        {isMade.is === 'missing' && signs(saysMissing(isMade.of[0]!.open, job.says))}
        <Made
          job={job}
          now={isMade}
          does={does}
          binned={setBinned}
          begins={async (words, file) =>
            say(<JobIn id={await begin(engine, words, { file, about: job.id })} done={done} />)
          }
        />
      </>
    )
  if (isChanging) return <Changing file={isChanging} asked={askedNow(job)} does={does} />
  const opens = itCanOpen(job)
  if (opens && !saidBefore(job).length) return <CanOpen says={job.says!} its={opens} />
  const isDone = isDeed(job),
    // While it goes on there's nothing to say yet.
    says = !isDone ? headOf(job) : isOpen(job) ? undefined : sayAfter(job),
    from = fromHere(job),
    isAsked = asksFrom || Boolean(job.opensFrom),
    isReady = Boolean(ready) || waitsForYes(job),
    itsWords = isReady ? undefined : asksFrom && from ? saysFrom(from) : needsThem(job) || !isDone ? toSign(job) : says,
    before = saidBefore(job)
  return (
    <>
      <div
        className={isDone ? 'reply job does' : 'reply job'}
        data-place={place}
        data-goes={job.stands === 'going' ? '' : undefined}
      >
        {itsWords && signs(itsWords)}
        {/* At the notch it goes by itself. */}
        {!onPaper && !(isDone && (isNotch || isOpen(job))) && (
          <button type="button" className="away" aria-label="Close" onClick={done}>
            <X size={19} aria-hidden />
          </button>
        )}
        {onPaper && before.length > 0 && <Before of={before} />}
        {isDone ? (
          <Parts job={job} does={does} asks={job.stands === 'asking' && !isReady && <Asks job={job} />} />
        ) : (
          <>
            {onPaper ? (
              <header className="asked" dir="auto">
                {askedNow(job)}
              </header>
            ) : (
              <AnswerHeading job={job} from={from} />
            )}
            {says && <p dir="auto">{says}</p>}
            <Steps job={job} undo={does.busy ? undefined : (step) => void does.undo(step)} />
          </>
        )}
        <Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />
        {made.length > (isDone ? 1 : 0) && <Thumbs files={made} />}
        {isDone && <Foot job={job} does={does} />}
        <WhereFrom
          key={turnOf(job)}
          from={from}
          asked={askedNow(job)}
          says={job.says}
          isAsked={isAsked}
          busy={does.busy}
          ask={(words) => void does.say(words)}
        />
        <Presses
          job={job}
          hasParts={isDone}
          stays={
            before.length > 0 && (
              <Go className="dark" to={['library', job.id]}>
                All of it
              </Go>
            )
          }
        />
      </div>
      <ThePart job={job} />
    </>
  )
}

/** Something is done for it, or was. A question that only had to be looked up has an answer, and nothing else. */
const isDeed = (job: Job) => job.stands !== 'done' || newestOf(job).some(({ looks }) => !looks)

/** It asks about the part it's at, so its question stands there. */
const Asks = ({ job }: { job: Job }) => (
  <div className="part-asks">
    <h2 dir="auto">{jobLine(job)}</h2>
    {job.question?.more && <More more={job.question.more} />}
    <div className="gap">
      <Choices job={job} />
    </div>
  </div>
)
const Before = ({ of }: { of: readonly Exchange[] }) => (
  <div className="paper-before">
    {of.slice(-MOST_BEFORE).map((one) => (
      <div key={one.at}>
        <p dir="auto">{one.asked}</p>
        <p dir="auto">{one.says ?? 'I didn’t answer that.'}</p>
      </div>
    ))}
  </div>
)
