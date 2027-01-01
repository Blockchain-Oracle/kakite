// A job on its own page: everything they said to it, every answer, and what was done.
import {
  askedNow,
  asksWhere,
  fromOf,
  isOpen,
  MOST_TALKED,
  saidBefore,
  saysFrom,
  type Exchange,
  type Job,
} from '@kakite/core/kept/job'
import { goesOnLater } from '@kakite/core/kept/job-line'
import { savedAction } from '@kakite/core/kept/outcome'
import { ArrowUp, Hand, Trash2, X } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { useDesk } from '../frame/desk.tsx'
import { fromHere, headOf, inLines, needsThem, ThePart, toSign, turnOf } from './job.tsx'
import { useHint, useInFront, useShape } from '../frame/shape-context.ts'
import { Button } from '../parts/button.tsx'
import { typeHere } from '../parts/focus.ts'
import { WhereFrom } from '../parts/from.tsx'
import { Look, madeIn } from '../parts/made.tsx'
import { More } from '../parts/more.tsx'
import { EarlierRows, Rows } from '../parts/rows.tsx'
import { JobMark } from '../parts/saved-mark.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { useThings } from '../use/things.ts'
import { Presses, Steps } from './job-steps.tsx'
import { useJobDoes } from './use-job.ts'
import { SignIt, SignsItself } from './sign-it.tsx'

/** Of a long talk the newest are what they came for. */
export const MOST_BEFORE = 3
/** What was said before, each with its answer. The first one's question is the name of the page. */
function Before({ job, asked, children }: { job: Job; asked: string; children: ReactNode }) {
  const all = saidBefore(job),
    [isWhole, setIsWhole] = useState(false),
    left = isWhole ? 0 : Math.max(0, all.length - MOST_BEFORE),
    more = askedNow(job).replace(`${asked}\n`, '')
  // What they said while it was at the first one.
  if (!all.length)
    return more === asked ? null : (
      <p className="also" dir="auto">
        {more}
      </p>
    )
  return (
    <>
      {all.length === MOST_TALKED - 1 && isWhole && <p className="soft">What came before this isn’t kept any more.</p>}
      {left > 0 && (
        <Button look="plain" onClick={() => setIsWhole(true)}>
          Show all {all.length + 1}
        </Button>
      )}
      {all.slice(left).map((one, i) => (
        <Fragment key={one.at}>
          {(left + i > 0 || one.asked !== asked) && <h2 dir="auto">{one.asked}</h2>}
          <Said one={one} before={all.slice(0, left + i)} />
        </Fragment>
      ))}
      {children}
      <h2 dir="auto">{askedNow(job)}</h2>
    </>
  )
}
const Said = ({ one, before }: { one: Exchange; before: Exchange[] }) => (
  <div className="says-so job">
    <p>
      <b dir="auto">{one.says ?? 'I didn’t answer that.'}</b>
    </p>
    <EarlierRows exchange={one} />
    <WhereFrom from={fromOf(one, before)} asked={one.asked} says={one.says} />
    {one.says && (
      <div className="gap">
        <SignIt words={[one.says, ...inLines(one)].join('\n')} isOld />
      </div>
    )}
  </div>
)

/** In a long talk the newest question is where they were, and what they ask on its page lands there too. */
function InSight() {
  const here = useRef<HTMLSpanElement>(null)
  // In braces: newer browsers give a promise back here, and React would take it for what to clean up.
  useEffect(() => {
    here.current?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [])
  return <span ref={here} hidden />
}

function readingDate(at: string, now = new Date()) {
  const when = new Date(at)
  return when.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(when.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
}

/** Opened from Home or the Library. Everything they say here is for this one. */
export function JobOpen({ job, from }: { job: Job; from: 'home' | 'library' }) {
  const { start, hold, active } = useDesk(),
    { keep } = useShape(),
    signWords = toSign(job)
  const [follow, setFollow] = useState<string>()
  const ask = useRef<HTMLButtonElement>(null)
  const closeFollow = () => {
    setFollow(undefined)
    requestAnimationFrame(() => ask.current?.focus({ preventScroll: true }))
  }
  const { go } = useWhere(),
    does = useJobDoes(job),
    says = headOf(job),
    { asked, madeAt, stands } = job,
    { files } = useThings(),
    made = job.rows?.some(({ file }) => file) ? [] : madeIn(job, files),
    making = stands === 'going' ? (job.steps.findLast((step) => step.stands === 'doing')?.makes ?? 0) : 0
  const turn = turnOf(job),
    its = fromHere(job),
    [asksFrom, setAsksFrom] = useState<string>(),
    isAsked = asksFrom === turn || Boolean(job.opensFrom)
  const latest = job.talked?.at(-1)
  const at = latest?.at ?? madeAt
  const label = savedAction(job)?.says ?? (goesOnLater(job) ? 'Coming up' : latest ? askedNow(job) : 'You asked')
  // An old one isn't signed again only because they look at it. What comes while they're here is.
  const [was] = useState(isOpen(job) ? undefined : turn),
    itsWords = asksFrom === turn && its ? saysFrom(its) : turn === was ? undefined : toSign(job)
  useHint(stands === 'asking' ? undefined : 'Ask me more')
  useInFront({
    said: () => undefined,
    job: job.id,
    talks: true,
    heard: (words) => {
      if (!its || !asksWhere(words)) return undefined
      setAsksFrom(turn)
      return ''
    },
  })
  return (
    <>
      {itsWords && <SignsItself id={turn} words={itsWords} isExact={needsThem(job)} />}
      <section className="reading-paper" data-from={from}>
        <header className="reading-title">
          <JobMark job={job} />
          <span>
            <bdi>{label}</bdi>
            <time dateTime={at}>{readingDate(at)}</time>
          </span>
          {from === 'library' && (
            <Go to={['library']} replace className="reading-close">
              Close
            </Go>
          )}
        </header>
        <div className="reading-body">
          <article className="talked" data-lit={stands === 'asking' ? '' : undefined}>
            <h1 dir="auto">{asked}</h1>
            <Before job={job} asked={asked}>
              <Steps isPage earlier job={job} undo={does.busy ? undefined : (step) => void does.undo(step)} />
            </Before>
            <div className="says-so job">
              {saidBefore(job).length > 0 && <InSight key={`${turn} ${stands} ${says}`} />}
              <div role="status">
                {says && (
                  <p>
                    <b>{says}</b>
                  </p>
                )}
                <Steps isPage job={job} undo={does.busy ? undefined : (step) => void does.undo(step)} />
                <Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />
                {job.question?.more && <More more={job.question.more} />}
              </div>
              <WhereFrom
                key={`${turn} ${isAsked}`}
                from={its}
                asked={askedNow(job)}
                says={job.says}
                isAsked={isAsked}
                busy={does.busy}
                ask={(words) => void does.say(words)}
              />
              <Presses isPage job={job} />
            </div>
            <ThePart job={job} />
          </article>
          {(made.length > 0 || making > 0) && (
            <section className="which made-here">
              {making > 0 && <p className="soft">You can go and do something else.</p>}
              <ol>
                {made.map((file) => (
                  <li key={file.id}>
                    <Go to={['library', file.id]}>
                      <Look file={file} />
                      <b>{file.number ?? file.name}</b>
                    </Go>
                  </li>
                ))}
                {Array.from({ length: making }, (_, i) => (
                  <li key={i}>
                    <span className="soon">{i === 0 && <span className="spinner" aria-hidden />}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <footer className="reading-actions">
          {follow === undefined ? (
            <button type="button" className="btn" ref={ask} onClick={() => setFollow('')}>
              Ask on
            </button>
          ) : (
            <form
              className="reading-follow"
              onSubmit={(event) => {
                event.preventDefault()
                const words = follow.trim()
                if (!words || active) return
                closeFollow()
                void keep(words, { typed: true })
              }}
            >
              <button type="button" className="btn" aria-label="Sign a follow-up" onClick={start} disabled={active}>
                <Hand size={20} aria-hidden />
              </button>
              <input
                ref={typeHere}
                placeholder="Sign or type more"
                aria-label="Sign or type more"
                autoComplete="off"
                value={follow}
                onChange={(e) => {
                  hold()
                  setFollow(e.target.value)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    closeFollow()
                  }
                }}
              />
              {follow.trim() && (
                <button type="submit" className="btn" aria-label="Ask Kakite" disabled={active}>
                  <ArrowUp size={20} aria-hidden />
                </button>
              )}
              <button type="button" aria-label="Close follow-up" onClick={closeFollow}>
                <X size={18} aria-hidden />
              </button>
            </form>
          )}
          {signWords && follow === undefined && <SignIt isOnPage words={signWords} isExact={needsThem(job)} />}
          {!isOpen(job) && follow === undefined && (
            <button
              type="button"
              className="remove-saved"
              aria-label="Delete"
              disabled={does.busy}
              onClick={() => {
                void does.drop()
                go(`/${from}`, true)
              }}
            >
              <Trash2 size={20} aria-hidden />
            </button>
          )}
        </footer>
      </section>
    </>
  )
}
