// Something they asked for, from "Thinking" to done: what it's doing now, what's done, its question, and Stop. The same in the black shape and as a page of its own.
import { asFault } from '@kakite/core/faults'
import { asksWhere, askedNow, becameOf, canUndo, didOf, failedIn, fromOf, isOpen, MOST_TALKED, newestOf, saidBefore, saysFrom, type Exchange, type Job, type Step, type ToJobs } from '@kakite/core/jobs'
import { Check, ChevronLeft, CircleHelp, Clock, ExternalLink, ShieldCheck, Undo2, X } from 'lucide-react'
import { Fragment, lazy, Suspense, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { useToJobs } from '../data/jobs.ts'
import { useThings } from '../data/things.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { detailOf, More } from '../parts/more.tsx'
import { Look, madeIn, Thumbs } from '../parts/made.tsx'
import { Rows } from '../parts/rows.tsx'
import { comesOn, dayOf, timeOf } from '../parts/when.ts'
import { CONNECT } from './connect.tsx'
import { WhereFrom } from './from.tsx'
import { useNote } from './note.tsx'
import { useHint, useInFront, useShape } from './shape-context.ts'
import { SignIt, SignsItself } from './signer.tsx'
import { Go, useWhere } from './where.tsx'

/** Settings of every kind, and only few answers are about one. So they come when they're needed. */
const PartHere = lazy(() => import('../places/part-here.tsx'))

/** Of a long one only so many at first, so Stop never leaves the screen. */
const MOST_SHOWN = 4

/** How it stands, in a few words. The same in a list, beside the shape and in it. */
export function jobLine(job: Job) {
  const { stands, steps, question, needs, says, wakesAt } = job
  if (stands === 'waits' && wakesAt) return `I go on ${comesOn(wakesAt)}`
  if (stands === 'going') return steps.findLast((step) => step.stands === 'doing')?.says ?? 'Thinking'
  if (stands === 'asking') return question?.says ?? (needs ? `It needs ${needs.name}` : 'It has a question')
  if (stands === 'waits' || waitsForYes(job)) return 'It waits for your yes'
  // What it said then was about its cards. This is what became of them, and of everything else in it.
  const newest = newestOf(job)
  if (stands === 'done' && newest.some((step) => step.card)) return becameOf({ steps: newest }) ?? says ?? 'Done'
  return says ?? (stands === 'done' ? 'Done' : 'Stopped')
}

/** One of its cards still lies there. */
/** It has set itself a time, and goes on then with everything closed. */
export const goesOnLater = ({ stands, wakesAt }: Job) => stands === 'waits' && Boolean(wakesAt)
export const waitsForYes = ({ steps }: Job) => steps.some(({ card, stands }) => card && stands === 'waits')

/** Everything that can be done with one. What goes wrong is said at the bottom. */
function useDoes({ id }: Pick<Job, 'id'>) {
  const toJobs = useToJobs(), tell = useNote(), [busy, setBusy] = useState(false)
  const act = async (asked: ToJobs) => { setBusy(true); try { await toJobs(asked) } catch (error) { tell({ words: asFault(error).says }) } finally { setBusy(false) } }
  return {
    busy,
    say: (words: string) => act({ do: 'say', id, words }), stop: () => act({ do: 'stop', id }), goOn: () => act({ do: 'go on', id }), drop: () => act({ do: 'drop', id }),
    undo: (step?: string) => act({ do: 'undo', id, ...(step && { step }) }),
  }
}

const MARKS: Record<Step['stands'], ReactNode> = {
  doing: <span className="spinner" aria-label="Doing it" />, done: <Check className="yes" size={19} aria-label="Done" />, no: <X size={18} aria-label="It didn’t work" />, unsure: <CircleHelp size={18} aria-label="I’m not sure" />,
  waits: <Clock size={18} aria-label="It waits" />, undone: <Undo2 size={18} aria-label="Taken back" />,
}

/** While it goes on, everything it does. Afterwards only what it changed. */
export function Steps({ job, undo, isPage = false }: { job: Job; undo?: ((step: string) => void) | undefined; /** There's room for all of it. */ isPage?: boolean }) {
  const [isWhole, setIsWhole] = useState(isPage), failed = new Set(failedIn(job)), did = new Set([...didOf(job), ...failed]), all = job.stands === 'going' ? job.steps : job.steps.filter((step) => did.has(step) || step.warns || (goesOnLater(job) && step.stands === 'waits'))
  // What went wrong is never among the ones that are left out.
  const last = new Set([...all.filter((step) => failed.has(step)), ...all.filter((step) => !failed.has(step)).toReversed()].slice(0, MOST_SHOWN)), shown = isWhole ? all : all.filter((step) => last.has(step)), more = all.length - shown.length, many = job.steps.filter(({ canUndo: can, stands }) => can && stands === 'done').length > 1
  if (!all.length) return null
  return (
    <ul className="steps">
      {more > 0 && <li className="before"><button type="button" onClick={() => setIsWhole(true)}>Show all {all.length}</button></li>}
      {shown.map(({ id, says, stands, app, logo, link, canUndo: can, card, warns }) => (warns ? <Warned key={id} says={says} words={warns} /> : (
        <li key={id} data-stands={stands}>
          {MARKS[stands]}
          <span>{says}{app && <> <small>{logo && <AppMark app={logo} name={app} small />}{app}</small></>}</span>
          {link?.startsWith('https://') && <a href={link} target="_blank" rel="noreferrer" aria-label={`Open “${says}”`}><ExternalLink size={18} aria-hidden /></a>}
          {card && stands === 'waits' && <Go to={['home', card]}>Look</Go>}
          {many && can && stands === 'done' && undo && <button type="button" aria-label={`Undo “${says}”`} onClick={() => undo(id)}><Undo2 size={18} aria-hidden /></button>}
        </li>
      )))}
    </ul>
  )
}

/** Somebody else's words that tried to give Kakite orders. They're only shown, as what they are. */
function Warned({ says, words }: { says: string; words: string }) {
  const [isShown, setIsShown] = useState(false)
  return <li className="warned"><ShieldCheck className="yes" size={19} aria-hidden /><span>{says}</span><button type="button" aria-expanded={isShown} onClick={() => setIsShown(!isShown)}>{isShown ? 'Hide' : 'Show me'}</button>{isShown && <q dir="auto">{words}</q>}</li>
}

const WITHOUT = 'Do it without that app.', MORE = 'Tell me more'
/** What it made or got out, when that isn't shown in its rows already. */
const besideRows = (job: Job, all: Parameters<typeof madeIn>[1]) => (job.stands === 'going' || job.rows?.some(({ file }) => file) ? [] : madeIn(job, all))
/** What can be pressed. The first one is what most people want then. */
function Presses({ job, stays }: { job: Job; /** What else there is, where it's shown. */ stays?: ReactNode }) {
  const { stands, question, needs, again, next = [], says } = job, { busy, say, stop, undo, goOn } = useDoes(job), { cards, files } = useThings(), made = besideRows(job, files)
  const itsWords = toSign(job), its = cards.filter(({ group, stands: how }) => group === job.id && (how === 'waiting' || how === 'not-sent'))
  return (
    <div className="gap">
      {question?.choices.map((one, i) => <button key={one} type="button" className={i ? 'dark' : 'dark white'} disabled={busy} onClick={() => void say(one)}>{one}</button>)}
      {needs && <><Go className="dark white" to={['apps', ...(needs.app.startsWith('own_') && needs.id ? [needs.id] : [CONNECT, needs.app])]}>{needs.id ? `Sign in to ${needs.name}` : `Connect ${needs.name}`}</Go><button type="button" className="dark" disabled={busy} onClick={() => void say(WITHOUT)}>Without it</button></>}
      {its[0] && stands !== 'going' && <Go className="dark white" to={['home', its[0].id]}>{its.length > 1 ? `Look at the ${its.length}` : 'Look at it'}</Go>}
      {made[0] && <Go className="dark white" to={['library', made[0].id]}>{made.length === 1 ? 'See it' : 'See them'}</Go>}
      {again && <button type="button" className="dark white" disabled={busy} onClick={() => void goOn()}>{stands === 'stuck' && didOf(job).length ? 'Go on' : 'Try again'}</button>}
      {next.map((one, i) => <button key={one} type="button" className={i || its[0] || made[0] ? 'dark' : 'dark white'} disabled={busy} onClick={() => void say(one)}>{one}</button>)}
      {isOpen(job) && <button type="button" className="dark" disabled={busy} onClick={() => void stop()}>Stop</button>}
      {!isOpen(job) && canUndo(job) && <button type="button" className="dark" disabled={busy} onClick={() => void undo()}><Undo2 size={16} aria-hidden />Undo</button>}
      {stands === 'done' && !next.length && (job.links ?? job.looked) && <button type="button" className="dark" disabled={busy} onClick={() => void say(MORE)}>{MORE}</button>}
      {stands === 'done' && says && !job.rows && !didOf(job).length && <Copy className="dark" words={says} />}
      {itsWords && <SignIt words={itsWords} isExact={needsThem(job)} />}
      {stays}
    </div>
  )
}

/** What there's to say about it, big. While it goes on that's the step it's at. */
const headOf = (job: Job) => (job.stands === 'going' ? (job.steps.length ? undefined : 'Thinking') : goesOnLater(job) ? jobLine(job) : job.stands === 'waits' || waitsForYes(job) ? (job.says ?? 'It waits for your yes') : jobLine(job))

/** The same to be signed: with every line of a list, and everything its question stands on. While it goes on there's nothing to sign. */
const inLines = (rows: Job['rows'] = []) => rows.map(({ what, who, when }) => [what, who, when].filter(Boolean).join(', '))
export const toSign = (job: Job) => (job.stands === 'going' ? undefined : [headOf(job), ...(job.question?.more ?? []).map(detailOf), ...inLines(job.rows)].filter(Boolean).join('\n') || undefined)
/** Nothing goes on before they've said something. */
const needsThem = (job: Job) => job.stands === 'asking' || waitsForYes(job)

/** So many answers it has given. The same words said twice are signed twice. */
const turnOf = (job: Job) => `${job.id} ${job.talked?.length ?? 1}`
/** What's next to an answer: where it's from, and the part of Kakite it's about. */
const fromHere = (job: Job) => (job.stands === 'done' ? fromOf(job, saidBefore(job)) : undefined)
const ThePart = ({ job }: { job: Job }) => job.part && !isOpen(job) && <Suspense><PartHere id={job.part} /></Suspense>

/** Cards that have opened by themselves. After that it's up to them. */
const opened = new Set<string>()

/** In the black shape. What they say next can be about this one. */
export function JobIn({ id, asksFrom = false, done }: { id: string; /** "How do you know?" */ asksFrom?: boolean; done: () => void }) {
  const { jobOf, cards, files } = useThings(), { inView } = useShape(), { go } = useWhere(), job = jobOf(id), is = job?.id ?? id, does = useDoes({ id: is })
  useEffect(() => inView(is), [is, inView])
  // It's ready for their yes. That's something to look at, so it opens by itself, once.
  const made = job ? besideRows(job, files) : [], ready = job && job.stands !== 'going' ? cards.find(({ group, stands }) => group === is && stands === 'waiting')?.id : undefined, open = useEffectEvent((card: string) => { if (opened.has(card)) return; opened.add(card); go(`/home/${card}`) })
  useEffect(() => { if (ready) open(ready) }, [ready])
  if (!job) return <div className="reply job"><p><span className="spinner" aria-hidden /> Thinking</p></div>
  const says = headOf(job), from = fromHere(job), isAsked = asksFrom || Boolean(job.opensFrom), itsWords = asksFrom && from ? saysFrom(from) : toSign(job), before = saidBefore(job).length
  return (
    <>
      <div className="reply job">
        {itsWords && <SignsItself id={turnOf(job)} words={itsWords} asks={needsThem(job) ? 'now' : true} isExact={needsThem(job)} />}
        <button type="button" className="away" aria-label="Close" onClick={done}><X size={19} aria-hidden /></button>
        <p><small>{askedNow(job)}</small>{says && <>{job.stands === 'going' && <span className="spinner" aria-hidden />} {says}</>}</p>
        <Steps job={job} undo={(step) => void does.undo(step)} />
        <Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />
        {made.length > 0 && <Thumbs files={made} />}
        {job.question?.more && <More more={job.question.more} />}
        <WhereFrom key={turnOf(job)} from={from} asked={askedNow(job)} says={job.says} isAsked={isAsked} busy={does.busy} ask={(words) => void does.say(words)} />
        <Presses job={job} stays={before > 0 && <Go className="dark" to={['library', job.id]}>All of it</Go>} />
      </div>
      <ThePart job={job} />
    </>
  )
}

/** Of a long talk the newest are what they came for. */
const MOST_BEFORE = 3
/** What was said before, each with its answer. The first one's question is the name of the page. */
function Before({ job, asked }: { job: Job; asked: string }) {
  const all = saidBefore(job), [isWhole, setIsWhole] = useState(false), left = isWhole ? 0 : Math.max(0, all.length - MOST_BEFORE), more = askedNow(job).replace(`${asked}\n`, '')
  // What they said while it was at the first one.
  if (!all.length) return more === asked ? null : <p className="also" dir="auto">{more}</p>
  return (
    <>
      {all.length === MOST_TALKED - 1 && isWhole && <p className="soft">What came before this isn’t kept any more.</p>}
      {left > 0 && <Button look="plain" onClick={() => setIsWhole(true)}>Show all {all.length + 1}</Button>}
      {all.slice(left).map((one, i) => <Fragment key={one.at}>{(left + i > 0 || one.asked !== asked) && <h2 dir="auto">{one.asked}</h2>}<Said one={one} before={all.slice(0, left + i)} /></Fragment>)}
      <h2 dir="auto">{askedNow(job)}</h2>
    </>
  )
}
const Said = ({ one, before }: { one: Exchange; before: Exchange[] }) => (
  <div className="says-so job">
    <p><b dir="auto">{one.says ?? 'I didn’t answer that.'}</b></p>
    {one.rows && <ol className="rows">{one.rows.map(({ what, who, when }, i) => <li key={`${i} ${what}`}><span className="mark">{i + 1}</span><span><b dir="auto">{what}</b>{(who ?? when) && <small>{[who, when].filter(Boolean).join(', ')}</small>}</span></li>)}</ol>}
    <WhereFrom from={fromOf(one, before)} asked={one.asked} says={one.says} />
    {one.says && <div className="gap"><SignIt words={[one.says, ...inLines(one.rows)].join('\n')} isOld /></div>}
  </div>
)

/** In a long talk the newest question is where they were, and what they ask on its page lands there too. */
function InSight() {
  const here = useRef<HTMLSpanElement>(null)
  // In braces: newer browsers give a promise back here, and React would take it for what to clean up.
  useEffect(() => { here.current?.parentElement?.scrollIntoView({ block: 'nearest' }) }, [])
  return <span ref={here} hidden />
}

/** Opened from Home or the Library. Everything they say here is for this one. */
export function JobOpen({ job, from }: { job: Job; from: 'home' | 'library' }) {
  const { go } = useWhere(), does = useDoes(job), says = headOf(job), { asked, madeAt, stands } = job, { files } = useThings(), made = job.rows?.some(({ file }) => file) ? [] : madeIn(job, files), making = stands === 'going' ? (job.steps.findLast((step) => step.stands === 'doing')?.makes ?? 0) : 0
  const turn = turnOf(job), its = fromHere(job), [asksFrom, setAsksFrom] = useState<string>(), isAsked = asksFrom === turn || Boolean(job.opensFrom)
  // An old one isn't signed again only because they look at it. What comes while they're here is.
  const [was] = useState(isOpen(job) ? undefined : turn), itsWords = asksFrom === turn && its ? saysFrom(its) : turn === was ? undefined : toSign(job)
  useHint(stands === 'asking' ? undefined : 'Ask me more')
  useInFront({ said: () => undefined, job: job.id, talks: true, heard: (words) => { if (!its || !asksWhere(words)) return undefined; setAsksFrom(turn); return '' } })
  return (
    <>
      {itsWords && <SignsItself id={turn} words={itsWords} isExact={needsThem(job)} />}
      <header className="head"><Go className="back" to={[from]}><ChevronLeft size={20} aria-hidden />{from === 'home' ? 'Home' : 'Library'}</Go></header>
      <article className="letter talked" data-lit={stands === 'asking' ? '' : undefined}>
        <h1 dir="auto">{asked}</h1>
        <p className="soft">{dayOf(madeAt)} at {timeOf(madeAt)}</p>
        <Before job={job} asked={asked} />
        <div className="says-so job">
          {saidBefore(job).length > 0 && <InSight key={`${turn} ${stands} ${says}`} />}
          <div role="status">{says && <p><b>{says}</b></p>}<Steps isPage job={job} undo={(step) => void does.undo(step)} /><Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />{job.question?.more && <More more={job.question.more} />}</div>
          <WhereFrom key={`${turn} ${isAsked}`} from={its} asked={askedNow(job)} says={job.says} isAsked={isAsked} busy={does.busy} ask={(words) => void does.say(words)} />
          <Presses job={job} stays={!isOpen(job) && <button type="button" className="dark" disabled={does.busy} onClick={() => { void does.drop(); go(`/${from}`) }}>Delete</button>} />
        </div>
        <ThePart job={job} />
      </article>
      {(made.length > 0 || making > 0) && (
        <section className="which made-here">
          {making > 0 && <p className="soft">You can go and do something else.</p>}
          <ol>
            {made.map((file) => <li key={file.id}><Go to={['library', file.id]}><Look file={file} /><b>{file.number ?? file.name}</b></Go></li>)}
            {Array.from({ length: making }, (_, i) => <li key={i}><span className="soon">{i === 0 && <span className="spinner" aria-hidden />}</span></li>)}
          </ol>
        </section>
      )}
    </>
  )
}
