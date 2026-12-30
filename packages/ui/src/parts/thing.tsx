import { AtSign, Check, ChevronRight, CircleAlert, Clock, Feather, Hand, MessageSquareText, Send, Signature, StickyNote, Timer, Undo2, Users, Zap } from 'lucide-react'
import { outcome } from '../data/result.ts'
import type { Job } from '@kakite/core/jobs'
import { FAULTS } from '@kakite/core/faults'
import { beganWith, longIn } from '@kakite/core/talk/kept'
import type { Body, Kind } from '@kakite/core/things'
import type { Mine, MyCard, Of } from '../data/things.ts'
import { CardMark, standsLine, titleOf } from '../frame/card.tsx'
import { goesOnLater, jobLine, waitsForYes } from '../frame/job.tsx'
import { howItWent, toWhom } from '../frame/send-out.tsx'
import { Go, useWhere } from '../frame/where.tsx'
import { Face } from './face.tsx'
import { timeOf } from './when.ts'

/** Only when it isn't where it should be. */
export const whatIsWrong = ({ waiting, stuck }: Mine) => {
  if (stuck) return `Only on this device. ${FAULTS[stuck].says}`
  return waiting ? 'Only on this device so far' : undefined
}

/** What it's about, in a line: a letter's first words after "Dear Maya,", and a list without its dashes. */
export function inOneLine(words: string) {
  const lines = words.split('\n').map((line) => line.trim()).filter(Boolean)
  if (lines.length > 1 && lines[0]!.endsWith(',')) lines.shift()
  const [first = ''] = lines, listed = lines.filter((line) => line.startsWith('- '))
  return first.startsWith('- ') ? listed.map((line) => line.slice(2)).join(', ') : first
}

export function ThingLine({ thing }: { thing: Mine }) {
  const wrong = whatIsWrong(thing), { to, went } = thing.body as Body<'note'>, says = [toWhom({ to }), went ? howItWent(went) : to !== undefined && 'Not sent yet'].filter(Boolean).join('. ')
  return (
    <Go className="item" to={['library', thing.id]}>
      {to === undefined ? <span className="mark"><StickyNote size={21} aria-hidden /></span> : <ToMark to={to} />}
      <span><b>{inOneLine(thing.words)}</b>{(wrong ?? says) && <small>{wrong ?? says}</small>}</span>
      <time dateTime={thing.madeAt}>{timeOf(thing.madeAt)}</time>
    </Go>
  )
}

/** A talk they kept: what came out of it, or what it began with. */
export function TalkLine({ thing }: { thing: Of<'talk'> }) {
  const { id, words, body, madeAt } = thing, long = longIn(body), began = beganWith(body)
  return (
    <Go className="item" to={['library', id]}>
      <span className="mark"><Users size={21} aria-hidden /></span>
      <span><b>{words}</b><small className="one-line">{whatIsWrong(thing) ?? (body.agreed?.short || `${long ? `${long}. ` : ''}${began ? `“${began}”` : ''}`)}</small></span>
      <time dateTime={madeAt}>{timeOf(madeAt)}</time>
    </Go>
  )
}

/** A name gets its letter. "Your landlord" isn't one. */
const ToMark = ({ to }: { to: string }) => (/^\p{Lu}/u.test(to) ? <Face name={to} /> : <span className="mark"><Send size={20} aria-hidden /></span>)

/** On Home: somebody's waiting for it, so that comes first. */
export function DraftLine({ thing: { id, words, body } }: { thing: Mine }) {
  const { to = '' } = body as Body<'note'>
  return <Go className="item" to={['home', id]}><ToMark to={to} /><span><b>{toWhom({ to })}</b><small className="one-line">{inOneLine(words)}</small></span><ChevronRight size={20} aria-hidden /></Go>
}

/** Something that was sent, or still waits. `of` is how many go out with it. */
export function CardLine({ card, in: place, of = 1 }: { card: MyCard; in: 'home' | 'library'; of?: number }) {
  const isPlain = card.stands === 'waiting' || card.stands === 'sent'
  return (
    <Go className="item" to={[place, card.id]}>
      <CardMark card={card} />
      <span><b>{titleOf(card)}{of > 1 && ` and ${of - 1} more`}</b><small className="one-line">{isPlain ? inOneLine(card.words) : standsLine(card)}</small></span>
      {place === 'home' ? <ChevronRight size={20} aria-hidden /> : <time dateTime={card.stoodAt}>{timeOf(card.stoodAt)}</time>}
    </Go>
  )
}

/** Something they asked for: how it goes, or what came of it. */
export function JobLine({ job, in: place }: { job: Job; in: 'home' | 'library' }) {
  const { inside: [selected] } = useWhere()
  const { failed, waiting, undone } = outcome(job)
  if (place === 'library') return <Go className="item question-line" aria-current={selected === job.id ? 'true' : undefined} to={[place, job.id]}>
    <span className="mark asked-mark"><Hand size={22} aria-hidden /></span>
    <span><b dir="auto">{inOneLine(job.asked)}</b><small className="one-line" dir="auto">{jobLine(job)}</small></span>
  </Go>
  const Mark = failed ? CircleAlert : waiting || waitsForYes(job) || goesOnLater(job) ? Clock : job.stands !== 'done' ? Zap : undone ? Undo2 : Check
  return (
    <Go className="item" to={[place, job.id]}>
      <span className="mark">{job.stands === 'going' ? <span className="spinner" aria-hidden /> : <Mark size={21} aria-hidden />}</span>
      <span><b>{inOneLine(job.asked)}</b><small className="one-line">{jobLine(job)}</small></span>
      <ChevronRight size={20} aria-hidden />
    </Go>
  )
}

const MARKS: Record<Kind, typeof StickyNote> = { note: StickyNote, text: Signature, word: AtSign, voice: Feather, timer: Timer, trick: Zap, talk: Users, phrase: MessageSquareText }
/** Anything of theirs, only to look at: a note, a text or a way of writing by its name, or a name they gave me. */
export function AnyLine({ thing: { kind, words, body, madeAt } }: { thing: Mine }) {
  const Mark = MARKS[kind], { name } = body as Partial<Body<'text'>>
  return (
    <div className="item">
      <span className="mark"><Mark size={21} aria-hidden /></span>
      <span><b>{name ?? inOneLine(words)}</b>{name !== undefined && <small className="one-line">{words.split(/\s*\n\s*/).join(', ')}</small>}</span>
      <time dateTime={madeAt}>{timeOf(madeAt)}</time>
    </div>
  )
}
