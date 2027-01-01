// Something they asked for, from "Thinking" to done: what it's doing now, what's done, its question, and Stop. The same in the black shape and as a page of its own.
import { asFault } from '@kakite/core/faults'
import {
  asksWhere,
  askedNow,
  didOf,
  failedIn,
  fromOf,
  isOpen,
  MOST_TALKED,
  newestOf,
  originOf,
  saidBefore,
  saysFrom,
  undoTargets,
  type Exchange,
  type Job,
  type Step,
  type ToJobs,
} from '@kakite/core/kept/job'
import { ArrowUp, Check, CircleHelp, Clock, ExternalLink, Hand, ShieldCheck, Trash2, Undo2, X } from 'lucide-react'
import { Fragment, lazy, Suspense, use, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnswerOnPaper, useDesk } from './desk.tsx'
import { useToJobs } from '../use/jobs.ts'
import { JobMark } from '../parts/saved-mark.tsx'
import { answerApp, outcome, pendingIn, readFailed, savedAction } from '@kakite/core/kept/outcome'
import { useThings } from '../use/things.ts'
import { AppMark, AppName } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { typeHere } from '../parts/focus.ts'
import { detailOf, More } from '../parts/more.tsx'
import { Look, madeIn, Thumbs } from '../parts/made.tsx'
import { EarlierRows, Rows } from '../parts/rows.tsx'
import { comesOn } from '../parts/when.ts'
import { CONNECT } from './connect.tsx'
import { WhereFrom } from '../parts/from.tsx'
import { useNote } from '../use/note.ts'
import { useHint, useInFront, useShape } from './shape-context.ts'
import { SignIt, SignsItself } from '../moments/sign-it.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'

/** Settings of every kind, and only few answers are about one. So they come when they're needed. */
const PartHere = lazy(() => import('../places/part-here.tsx'))

/** Of a long one only so many at first, so Stop never leaves the screen. */
const MOST_SHOWN = 4

/** How it stands, in a few words. The same in a list, beside the shape and in it. */
export function jobLine(job: Job) {
  const { stands, question, needs, says, wakesAt } = job
  if (stands === 'waits' && wakesAt) return `I go on ${comesOn(wakesAt)}`
  if (stands === 'going') {
    const step = pendingIn(job)
    return step?.looks && step.app ? 'Looking in ' + step.app : (step?.says ?? 'Thinking')
  }
  if (stands === 'asking') return question?.says ?? (needs ? `It needs ${needs.name}` : 'It has a question')
  if (stands === 'waits' || waitsForYes(job)) return 'It waits for your yes'
  if (stands === 'done') return outcome(job).words || says || 'Done'
  return says ?? 'Stopped'
}

/** One of its cards still lies there. */
/** It has set itself a time, and goes on then with everything closed. */
export const goesOnLater = ({ stands, wakesAt }: Job) => stands === 'waits' && Boolean(wakesAt)
export const waitsForYes = ({ steps }: Job) => steps.some(({ card, stands }) => card && stands === 'waits')

/** Everything that can be done with one. What goes wrong is said at the bottom. */
function useDoes({ id }: Pick<Job, 'id'>) {
  const toJobs = useToJobs(),
    tell = useNote(),
    [busy, setBusy] = useState(false)
  const act = async (asked: ToJobs) => {
    setBusy(true)
    try {
      await toJobs(asked)
    } catch (error) {
      tell({ words: asFault(error).says })
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    say: (words: string) => act({ do: 'say', id, words }),
    stop: () => act({ do: 'stop', id }),
    goOn: () => act({ do: 'go on', id }),
    drop: () => act({ do: 'drop', id }),
    undo: (step?: string) => act({ do: 'undo', id, ...(step && { step }) }),
  }
}

const MARKS: Record<Step['stands'], ReactNode> = {
  doing: <span className="spinner" aria-label="Doing it" />,
  done: <Check className="yes" size={19} aria-label="Done" />,
  no: <X size={18} aria-label="It didn’t work" />,
  unsure: <CircleHelp size={18} aria-label="I’m not sure" />,
  waits: <Clock size={18} aria-label="It waits" />,
  undone: <Undo2 size={18} aria-label="Taken back" />,
}

/** While it goes on, everything it does. Afterwards only what it changed. */
export function Steps({
  job,
  undo,
  isPage = false,
  earlier = false,
}: {
  job: Job
  earlier?: boolean
  undo?: ((step: string) => void) | undefined
  /** There's room for all of it. */ isPage?: boolean
}) {
  const [isWhole, setIsWhole] = useState(isPage),
    steps = earlier ? job.steps.slice(0, job.since ?? 0) : newestOf(job)
  const failed = new Set([
    ...failedIn({ steps }),
    ...steps.filter((step) => step.stands === 'unsure' || readFailed(step)),
  ])
  const did = new Set([...didOf({ steps }), ...failed]),
    all =
      !earlier && job.stands === 'going'
        ? steps.filter((step) => !step.dropped)
        : steps.filter((step) => did.has(step) || step.warns || (goesOnLater(job) && step.stands === 'waits'))
  // Keep problems and every eligible Undo target in sight.
  const pinned = new Set([...failed, ...undoTargets({ steps })])
  const rest = all
    .filter((step) => !pinned.has(step))
    .toReversed()
    .slice(0, Math.max(0, MOST_SHOWN - pinned.size))
  const shown = isWhole ? all : all.filter((step) => pinned.has(step) || rest.includes(step))
  const more = all.length - shown.length
  if (!all.length) return null
  const list = (
    <ul className="steps">
      {more > 0 && (
        <li className="before">
          <button type="button" onClick={() => setIsWhole(true)}>
            Show all {all.length}
          </button>
        </li>
      )}
      {shown.map(({ id, says, stands, looks, app, logo, account, link, canUndo: can, card, warns }) =>
        warns ? (
          <Warned key={id} says={says} words={warns} />
        ) : (
          <li key={id} data-stands={stands}>
            {MARKS[stands]}
            <span>
              {looks && app && stands === 'doing' ? (
                <>
                  Looking in <AppName name={app} logo={logo} />
                  {account && (
                    <>
                      {' '}
                      · <bdi>{account}</bdi>
                    </>
                  )}
                </>
              ) : (
                <>
                  {stands === 'unsure' ? 'Unconfirmed · ' : stands === 'no' ? 'Failed · ' : ''}
                  {says}
                  {app && (
                    <>
                      {' '}
                      <small>
                        <AppName name={app} logo={logo} />
                        {account && (
                          <>
                            {' '}
                            · <bdi>{account}</bdi>
                          </>
                        )}
                      </small>
                    </>
                  )}
                </>
              )}
            </span>
            {link?.startsWith('https://') && (
              <a href={link} target="_blank" rel="noreferrer" aria-label={`Open “${says}”`}>
                <ExternalLink size={18} aria-hidden />
              </a>
            )}
            {card && stands === 'waits' && <Go to={['home', card]}>Look</Go>}
            {!isOpen(job) && can && stands === 'done' && undo && (
              <button
                type="button"
                aria-label={`Undo “${says}”${account ? ' in ' + account : ''}`}
                onClick={() => undo(id)}
              >
                <Undo2 size={18} aria-hidden />
              </button>
            )}
          </li>
        ),
      )}
    </ul>
  )
  // The server keeps one boundary for the newest question. Never attribute
  // an older change to an individual exchange when its boundary is unknown.
  return earlier ? (
    <>
      <h2>Earlier actions</h2>
      <div className="says-so job earlier-actions">{list}</div>
    </>
  ) : (
    list
  )
}

/** Somebody else's words that tried to give Kakite orders. They're only shown, as what they are. */
function Warned({ says, words }: { says: string; words: string }) {
  const [isShown, setIsShown] = useState(false)
  return (
    <li className="warned">
      <ShieldCheck className="yes" size={19} aria-hidden />
      <span>{says}</span>
      <button type="button" aria-expanded={isShown} onClick={() => setIsShown(!isShown)}>
        {isShown ? 'Hide' : 'Show me'}
      </button>
      {isShown && <q dir="auto">{words}</q>}
    </li>
  )
}

const WITHOUT = 'Do it without that app.',
  MORE = 'Tell me more'
/** What it made or got out, when that isn't shown in its rows already. */
const besideRows = (job: Job, all: Parameters<typeof madeIn>[1]) =>
  job.stands === 'going' || job.rows?.some(({ file }) => file) ? [] : madeIn(job, all)
/** What can be pressed. The first one is what most people want then. */
function Presses({
  job,
  stays,
  isPage,
}: {
  job: Job
  isPage?: boolean
  /** What else there is, where it's shown. */ stays?: ReactNode
}) {
  const { stands, question, needs, again, next = [], says } = job,
    { busy, say, stop, undo, goOn } = useDoes(job),
    { cards, files } = useThings(),
    made = besideRows(job, files)
  const showAll = isPage && !isOpen(job) && undoTargets({ steps: job.steps }).length > 1
  const itsWords = toSign(job),
    its = cards.filter(({ group, stands: how }) => group === job.id && (how === 'waiting' || how === 'not-sent'))
  return (
    <div className="gap">
      {question?.choices.map((one, i) => (
        <button
          key={one}
          type="button"
          className={i ? 'dark' : 'dark white'}
          disabled={busy}
          onClick={() => void say(one)}
        >
          {one}
        </button>
      ))}
      {needs && (
        <>
          <Go
            className="dark white"
            to={['apps', ...(needs.app.startsWith('own_') && needs.id ? [needs.id] : [CONNECT, needs.app])]}
          >
            {needs.id ? 'Sign in to ' : 'Connect '}
            <AppName name={needs.name} logo={needs.app.startsWith('own_') ? undefined : needs.app} />
          </Go>
          <button type="button" className="dark" disabled={busy} onClick={() => void say(WITHOUT)}>
            Without it
          </button>
        </>
      )}
      {its[0] && stands !== 'going' && (
        <Go className="dark white" to={['home', its[0].id]}>
          {its.length > 1 ? `Look at the ${its.length}` : 'Look at it'}
        </Go>
      )}
      {made[0] && (
        <Go className="dark white" to={['library', made[0].id]}>
          {made.length === 1 ? 'See it' : 'See them'}
        </Go>
      )}
      {again && (
        <button type="button" className="dark white" disabled={busy} onClick={() => void goOn()}>
          {stands === 'stuck' && didOf(job).length ? 'Go on' : 'Try again'}
        </button>
      )}
      {next.map((one, i) => (
        <button
          key={one}
          type="button"
          className={i || its[0] || made[0] ? 'dark' : 'dark white'}
          disabled={busy}
          onClick={() => void say(one)}
        >
          {one}
        </button>
      ))}
      {isOpen(job) && (
        <button type="button" className="dark" disabled={busy} onClick={() => void stop()}>
          Stop
        </button>
      )}
      {showAll && (
        <button type="button" className="dark" disabled={busy} onClick={() => void undo()}>
          <Undo2 size={16} aria-hidden />
          Undo all changes
        </button>
      )}
      {stands === 'done' && !next.length && Boolean(job.links?.length || job.looked?.length) && (
        <button type="button" className="dark" disabled={busy} onClick={() => void say(MORE)}>
          {MORE}
        </button>
      )}
      {stands === 'done' && says && !job.rows && !didOf({ steps: newestOf(job) }).length && (
        <Copy className="dark" words={jobLine(job)} />
      )}
      {!isPage && itsWords && <SignIt words={itsWords} isExact={needsThem(job)} />}
      {stays}
    </div>
  )
}

/** What there's to say about it, big. While it goes on that's the step it's at. */
const headOf = (job: Job) =>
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
const inLines = ({ rows = [], looked }: Pick<Exchange, 'rows' | 'looked'>) =>
  rows.map((row) => {
    const source = originOf(row, looked)
    return [row.what, row.who, source?.app, source?.account, row.when].filter(Boolean).join(', ')
  })
export const toSign = (job: Job) =>
  job.stands === 'going'
    ? undefined
    : [headOf(job), ...(job.question?.more ?? []).map(detailOf), ...inLines(job)].filter(Boolean).join('\n') ||
      undefined
/** Nothing goes on before they've said something. */
const needsThem = (job: Job) => job.stands === 'asking' || waitsForYes(job)

/** So many answers it has given. The same words said twice are signed twice. */
const turnOf = (job: Job) => `${job.id} ${job.talked?.length ?? 1}`
/** What's next to an answer: where it's from, and the part of Kakite it's about. */
const fromHere = (job: Job) => (job.stands === 'done' ? fromOf(job, saidBefore(job)) : undefined)
const ThePart = ({ job }: { job: Job }) =>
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
  const paper = use(AnswerOnPaper)
  const result = (
    <>
      <JobAnswer {...props} onPaper={Boolean(paper)} />
      {children}
    </>
  )
  return paper ? createPortal(result, paper) : result
}

function JobAnswer({
  id,
  asksFrom = false,
  done,
  onPaper,
}: {
  onPaper: boolean
  id: string
  /** "How do you know?" */ asksFrom?: boolean
  done: () => void
}) {
  const { jobOf, cards, files } = useThings(),
    { inView } = useShape(),
    { go, place } = useWhere(),
    job = jobOf(id),
    is = job?.id ?? id,
    does = useDoes({ id: is })
  useEffect(() => inView(is), [is, inView])
  // It's ready for their yes. That's something to look at, so it opens by itself, once.
  const made = job ? besideRows(job, files) : [],
    ready =
      job && job.stands !== 'going'
        ? cards.find(({ group, stands }) => group === is && stands === 'waiting')?.id
        : undefined,
    open = useEffectEvent((card: string) => {
      if (opened.has(card)) return
      opened.add(card)
      go(`/home/${card}`)
    })
  useEffect(() => {
    if (ready) open(ready)
  }, [ready])
  if (!job)
    return (
      <div className="reply job" data-place={place}>
        <p>
          <span className="spinner" aria-hidden /> Thinking
        </p>
      </div>
    )
  const says = headOf(job),
    from = fromHere(job),
    isAsked = asksFrom || Boolean(job.opensFrom),
    itsWords = asksFrom && from ? saysFrom(from) : toSign(job),
    before = saidBefore(job).length
  return (
    <>
      <div className="reply job" data-place={place}>
        {itsWords && (
          <SignsItself
            id={turnOf(job)}
            words={itsWords}
            asks={needsThem(job) ? 'now' : true}
            isExact={needsThem(job)}
          />
        )}
        <button type="button" className="away" aria-label="Close" onClick={done}>
          <X size={19} aria-hidden />
        </button>
        {onPaper && before > 0 && (
          <div className="paper-before">
            {saidBefore(job)
              .slice(-MOST_BEFORE)
              .map((one) => (
                <div key={one.at}>
                  <p dir="auto">{one.asked}</p>
                  <p dir="auto">{one.says ?? 'I didn’t answer that.'}</p>
                </div>
              ))}
          </div>
        )}
        {onPaper ? (
          <header className="asked" dir="auto">
            {askedNow(job)}
          </header>
        ) : (
          <AnswerHeading job={job} from={from} />
        )}
        {says && (
          <p dir="auto">
            {job.stands === 'going' && <span className="spinner" aria-hidden />} {says}
          </p>
        )}
        <Steps job={job} undo={does.busy ? undefined : (step) => void does.undo(step)} />
        <Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />
        {made.length > 0 && <Thumbs files={made} />}
        {job.question?.more && <More more={job.question.more} />}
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
          stays={
            before > 0 && (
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

/** Of a long talk the newest are what they came for. */
const MOST_BEFORE = 3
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
    does = useDoes(job),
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
