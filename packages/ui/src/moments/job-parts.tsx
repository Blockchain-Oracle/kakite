// Your sentence, and what each part of it turned into. The part it's at is bright and has the line running under it, the next ones are grey, and a part that's done is the thing itself: a day, a clock, a person, a paper.
import { saysNext } from '@kakite/core/kept/every'
import { ordersIn } from '@kakite/core/kept/gave-orders'
import { isOpen, newestOf, type Job, type Step } from '@kakite/core/kept/job'
import { jobLine, waitsForYes } from '@kakite/core/kept/job-line'
import { pendingIn } from '@kakite/core/kept/outcome'
import { partsOf, saysMore, type Part } from '@kakite/core/kept/parts'
import { routineOf } from '@kakite/core/kept/routine'
import { titleOf, underOf } from '@kakite/core/kept/step-says'
import { Check, RotateCw, ShieldCheck } from 'lucide-react'
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { DayLeaf } from '../parts/day-leaf.tsx'
import { Look } from '../parts/made.tsx'
import { Thing } from '../parts/thing.tsx'
import { Go } from '../parts/which-window.tsx'
import { useIsSet, type Routine } from '../use/due.ts'
import { reduced } from '../use/reduced.ts'
import { useThings } from '../use/things.ts'
import { DayMoved } from './day-moved.tsx'
import { DuePicture } from './due.tsx'
import { useSignedAnswers } from './signed-answers.ts'
import type { Does } from './use-job.ts'

/** Of a long one only so many at first, so Stop never leaves the screen. */
const MOST_SHOWN = 4

/** Its own computer was asked, or an app was. What waits for a yes isn't being done. */
const isBusy = ({ stands, card }: Step) => stands === 'doing' || (stands === 'waits' && !card)
const needsALook = ({ stands, canUndo, dropped }: Step) =>
  !dropped && (stands === 'no' || stands === 'unsure' || (canUndo && stands === 'done'))

export function Parts({
  job,
  does,
  asks,
}: {
  job: Job
  does: Does
  /** Its question, where the part is that it's about. */ asks?: ReactNode
}) {
  const parts = partsOf(job),
    isOver = !isOpen(job),
    { under, beside } = ordersIn(
      newestOf(job),
      parts.flatMap(({ steps }) => steps),
    ),
    /** It was stopped before they came here, so there's no line that could stand still where it was. */
    [wasStill] = useState(Boolean(job.isBig)),
    ref = useBreaks(job.id, parts.length > 1 && !job.steps.length)
  return (
    <div className="job-parts" data-still={job.isBig ? (wasStill ? 'was' : 'now') : undefined} ref={ref}>
      {parts
        // What came of that one is the answer, and it stands under all of them.
        .filter(({ is }) => is !== 'said')
        .map((part) => (
          <One
            key={part.words}
            part={part}
            job={job}
            does={does}
            isOver={isOver}
            under={under}
            asks={part.is === 'now' && asks}
          />
        ))}
      {beside.map(({ id, from, title, small }) => (
        <Thing
          key={id}
          picture={from ? <AppMark app={from.logo} name={from.app!} /> : <ShieldCheck size={24} aria-hidden />}
          says={title}
          small={small}
        />
      ))}
    </div>
  )
}

function One({
  part: { words, is, steps },
  job,
  does,
  isOver,
  under,
  asks,
}: {
  part: Part
  job: Job
  does: Does
  isOver: boolean
  /** What else has to be known about one of them, by its id. */ under: Map<string, string>
  asks: ReactNode
}) {
  const [isWhole, setIsWhole] = useState(false),
    there = steps.filter((step) => !isBusy(step)),
    // What went wrong and what can be taken back never lies behind "All".
    first = new Set(
      [...there.filter(needsALook), ...there.toReversed()].slice(
        0,
        Math.max(MOST_SHOWN, there.filter(needsALook).length),
      ),
    ),
    shown = isWhole ? there : there.filter((one) => first.has(one))
  return (
    <div className="job-part" data-is={is}>
      {asks ||
        (is !== 'did' && (
          <p className="part-says" dir="auto">
            <span>
              {words.split(' ').map((word, i) => (
                <Fragment key={i}>
                  {i > 0 && ' '}
                  <i className="part-word">{word}</i>
                </Fragment>
              ))}
            </span>
          </p>
        ))}
      {shown.map((step) => (
        <Became key={step.id} step={step} under={under.get(step.id)} job={job} does={does} isOver={isOver} />
      ))}
      {shown.length < there.length && (
        <button type="button" className="all-of-it" onClick={() => setIsWhole(true)}>
          All {there.length}
        </button>
      )}
    </div>
  )
}

const nextOf = (one: Routine) => {
  const { paused, at } = routineOf(one)
  return paused ? 'Paused' : saysNext(at)
}
/** One thing it did, or couldn't. */
function Became({
  step,
  under,
  job,
  does,
  isOver,
}: {
  step: Step
  under: string | undefined
  job: Job
  does: Does
  isOver: boolean
}) {
  const { id, stands, dropped, link, card, canUndo, due, files, moved, logo } = step,
    set = useIsSet(due),
    isDueGone = Boolean(due) && !set,
    isGone = stands === 'undone' || Boolean(dropped) || isDueGone,
    isMissed = !dropped && (stands === 'no' || stands === 'unsure'),
    says = titleOf(step),
    its = {
      link: !isGone && link?.startsWith('https://') ? link : undefined,
      undo: isOver && canUndo && stands === 'done' && !does.busy ? () => void does.undo(id) : undefined,
    }
  if (moved && !dropped && (stands === 'done' || stands === 'undone'))
    return <DayMoved moved={moved} isBack={stands === 'undone'} app={logo} {...its} />
  return (
    <Thing
      picture={<Picture step={step} />}
      says={says}
      small={
        under ??
        (isDueGone
          ? underOf({ stands: 'undone' })
          : set?.kind === 'routine'
            ? nextOf(set)
            : underOf(step, undefined, job.puts))
      }
      is={isGone ? 'gone' : isMissed ? 'missed' : undefined}
      {...its}
    >
      {files?.length === 1 && stands === 'done' && (
        <Go className="thing-look" to={['library', files[0]!]}>
          See it
        </Go>
      )}
      {card && stands === 'waits' && (
        <Go className="thing-look" to={['home', card]}>
          Look
        </Go>
      )}
      {stands === 'no' && !dropped && isOver && job.stands !== 'stuck' && (
        <button
          type="button"
          className="thing-back"
          aria-label={`Try again: ${says}`}
          title="Try again"
          data-spins={does.busy ? '' : undefined}
          disabled={does.busy}
          onClick={() => void does.say(`Try “${says}” again.`)}
        >
          <RotateCw size={22} aria-hidden />
        </button>
      )}
    </Thing>
  )
}

/** The thing itself, each with the app it lives in. */
function Picture({ step: { due, card, files: made, when, app, logo, stands } }: { step: Step }) {
  const { cards, files } = useThings(),
    set = useIsSet(due),
    to = cards.find(({ id }) => id === card)?.to[0],
    paper = files.find(({ id }) => made?.includes(id)),
    badge = app && logo && <AppMark small app={logo} name={app} />
  if (set) return <DuePicture one={set} />
  if (to) return <PersonMark name={to.called ?? to.name} logo={logo} />
  if (paper) return <Look file={paper} />
  // What isn't there has no picture of its own yet.
  if (when && (stands === 'done' || stands === 'undone'))
    return (
      <>
        <DayLeaf when={when} />
        {badge}
      </>
    )
  return app ? <AppMark app={logo} name={app} /> : <Check size={24} aria-hidden />
}

/** What it's at right now, and Stop. Afterwards what there's still to say: nothing, when the things say it all. */
export function Foot({ job, does }: { job: Job; does: Does }) {
  const step = pendingIn(job),
    isWaiting = waitsForYes(job),
    line = job.stands === 'asking' || isWaiting ? '' : isOpen(job) ? jobLine(job) : sayAfter(job)
  // Its card has its own yes and its own bin.
  if (isWaiting || (!isOpen(job) && !line)) return null
  if (job.isBig) return <MayGoOn says={line!} does={does} />
  return (
    <div className="job-foot" role={isOpen(job) ? 'status' : undefined} data-over={isOpen(job) ? undefined : ''}>
      <span dir="auto">
        {isOpen(job) && step?.logo && <AppMark small app={step.logo} name={step.app ?? ''} />}
        {line}
      </span>
      {isOpen(job) && (
        <button type="button" disabled={does.busy} onClick={() => void does.stop()}>
          Stop
        </button>
      )}
    </div>
  )
}
/** It got far more than one order should be. Without an answer it stays where it is, and what's done is kept. */
function MayGoOn({ says, does: { busy, goOn, stop } }: { says: string; does: Does }) {
  useSignedAnswers(
    [
      { says: 'Go on', does: () => void goOn() },
      { says: 'Stop', does: () => void stop() },
    ],
    true,
  )
  return (
    <div className="job-foot" data-asks role="status">
      <span>{says}</span>
      <button type="button" disabled={busy} onClick={() => void stop()}>
        Stop
      </button>
      <button type="button" className="main" disabled={busy} onClick={() => void goOn()}>
        Go on
      </button>
    </div>
  )
}
/** Everything went, and the things stand there. Then only what they don't say is said. */
export const sayAfter = (job: Job) => {
  if (job.stands !== 'done') return jobLine(job)
  const hasUnclear = job.steps.some((step) => step.stands === 'unsure')
  return saysMore(job) ? job.says : hasUnclear ? jobLine(job) : undefined
}

/* ---------- each word goes from where it stood to its own line ---------- */

const broke = new Set<string>(),
  MOVES_MS = 460
function useBreaks(id: string, isFresh: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const all = ref.current
    if (!all || !isFresh || broke.has(id)) return
    broke.add(id)
    if (reduced()) return
    const words = [...all.querySelectorAll<HTMLElement>('.part-word')],
      whole = all.querySelector('.part-says')!.cloneNode() as HTMLElement,
      spring = getComputedStyle(all).getPropertyValue('--spring') || 'ease-out'
    // The sentence as it stood a moment ago, only to see where each word was in it.
    whole.classList.add('part-whole')
    for (const word of words) whole.append(word.cloneNode(true), ' ')
    all.append(whole)
    const was = [...whole.children].map((word) => word.getBoundingClientRect())
    whole.remove()
    for (const [i, word] of words.entries()) {
      const is = word.getBoundingClientRect()
      word.animate(
        [{ transform: `translate(${was[i]!.left - is.left}px, ${was[i]!.top - is.top}px)` }, { transform: 'none' }],
        { duration: MOVES_MS, easing: spring },
      )
    }
  }, [id, isFresh])
  return ref
}
