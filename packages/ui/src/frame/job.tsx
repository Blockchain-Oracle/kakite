// Something they asked for, from "Thinking" to done: what it's doing now, what's done, its question, and Stop. The same in the black shape and as a page of its own.
import { asFault } from '@kakite/core/faults'
import { becameOf, canUndo, didOf, failedIn, isOpen, type Job, type Step, type ToJobs } from '@kakite/core/jobs'
import { Check, ChevronLeft, CircleHelp, Clock, ExternalLink, ShieldCheck, Undo2, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { useToJobs } from '../data/jobs.ts'
import { useThings } from '../data/things.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Copy } from '../parts/copy.tsx'
import { More } from '../parts/more.tsx'
import { Look, madeIn, Thumbs } from '../parts/made.tsx'
import { Rows } from '../parts/rows.tsx'
import { comesOn, dayOf, timeOf } from '../parts/when.ts'
import { CONNECT } from './connect.tsx'
import { useNote } from './note.tsx'
import { useInFront, useShape } from './shape-context.ts'
import { SignIt, SignsItself } from './signer.tsx'
import { Go, useWhere } from './where.tsx'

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
  if (stands === 'done' && steps.some((step) => step.card)) return becameOf(job) ?? says ?? 'Done'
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

const WITHOUT = 'Do it without that app.'
/** What it made or got out, when that isn't shown in its rows already. */
const besideRows = (job: Job, all: Parameters<typeof madeIn>[1]) => (job.stands === 'going' || job.rows?.some(({ file }) => file) ? [] : madeIn(job, all))
/** What can be pressed. The first one is what most people want then. */
function Presses({ job, stays }: { job: Job; /** What else there is, where it's shown. */ stays?: ReactNode }) {
  const { stands, question, needs, again, links = [], next = [], says } = job, { busy, say, stop, undo, goOn } = useDoes(job), { cards, files } = useThings(), made = besideRows(job, files)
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
      {links.map(({ says: name, to }) => <a key={to} className="dark" href={to} target="_blank" rel="noreferrer">{name}</a>)}
      {stands === 'done' && says && !job.rows && !didOf(job).length && <Copy className="dark" words={says} />}
      {itsWords && <SignIt words={itsWords} />}
      {stays}
    </div>
  )
}

/** What there's to say about it, big. While it goes on that's the step it's at. */
const headOf = (job: Job) => (job.stands === 'going' ? (job.steps.length ? undefined : 'Thinking') : goesOnLater(job) ? jobLine(job) : job.stands === 'waits' || waitsForYes(job) ? (job.says ?? 'It waits for your yes') : jobLine(job))

/** The same to be signed, with every line of a list. While it goes on there's nothing to sign. */
const toSign = (job: Job) => (job.stands === 'going' ? undefined : [headOf(job), ...(job.rows ?? []).map(({ what, who, when }) => [what, who, when].filter(Boolean).join(', '))].filter(Boolean).join('\n') || undefined)

/** Cards that have opened by themselves. After that it's up to them. */
const opened = new Set<string>()

/** In the black shape. What they say next can be about this one. */
export function JobIn({ id, done }: { id: string; done: () => void }) {
  const { jobs } = useThings(), { inView } = useShape(), { go } = useWhere(), job = jobs.find((one) => one.id === id), does = useDoes({ id })
  useEffect(() => inView(id), [id, inView])
  // It's ready for their yes. That's something to look at, so it opens by itself, once.
  const { cards, files } = useThings(), made = job ? besideRows(job, files) : [], ready = job && job.stands !== 'going' ? cards.find(({ group, stands }) => group === id && stands === 'waiting')?.id : undefined, open = useEffectEvent((card: string) => { if (opened.has(card)) return; opened.add(card); go(`/home/${card}`) })
  useEffect(() => { if (ready) open(ready) }, [ready])
  if (!job) return <div className="reply job"><p><span className="spinner" aria-hidden /> Thinking</p></div>
  const says = headOf(job), itsWords = toSign(job)
  return (
    <div className="reply job">
      {itsWords && <SignsItself id={job.id} words={itsWords} asks />}
      <button type="button" className="away" aria-label="Close" onClick={done}><X size={19} aria-hidden /></button>
      <p><small>{job.asked}</small>{says && <>{job.stands === 'going' && <span className="spinner" aria-hidden />} {says}</>}</p>
      <Steps job={job} undo={(step) => void does.undo(step)} />
      <Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />
      {made.length > 0 && <Thumbs files={made} />}
      {job.question?.more && <More more={job.question.more} />}
      <Presses job={job} />
    </div>
  )
}

/** Opened from Home or the Library. */
export function JobOpen({ job, from }: { job: Job; from: 'home' | 'library' }) {
  const { go } = useWhere(), does = useDoes(job), says = headOf(job), { asked, madeAt, stands } = job, { files } = useThings(), made = job.rows?.some(({ file }) => file) ? [] : madeIn(job, files), making = stands === 'going' ? (job.steps.findLast((step) => step.stands === 'doing')?.makes ?? 0) : 0
  useInFront({ said: () => undefined, job: job.id })
  return (
    <>
      <header className="head"><Go className="back" to={[from]}><ChevronLeft size={20} aria-hidden />{from === 'home' ? 'Home' : 'Library'}</Go></header>
      <article className="letter" data-lit={stands === 'asking' ? '' : undefined}>
        <h1 dir="auto">{asked}</h1>
        <p className="soft">{dayOf(madeAt)} at {timeOf(madeAt)}</p>
        <div className="says-so job"><div role="status">{says && <p><b>{says}</b></p>}<Steps isPage job={job} undo={(step) => void does.undo(step)} /><Rows job={job} files={files} busy={does.busy} say={(words) => void does.say(words)} />{job.question?.more && <More more={job.question.more} />}</div><Presses job={job} stays={!isOpen(job) && <button type="button" className="dark" disabled={does.busy} onClick={() => { void does.drop(); go(`/${from}`) }}>Delete</button>} /></div>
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
