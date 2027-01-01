import { FAULTS } from '@kakite/core/faults'
import { askedNow, type Job } from '@kakite/core/kept/job'
import type { Mine, MyCard, Of } from '@kakite/core/kept/kept'
import { savedAction } from '@kakite/core/kept/outcome'
import { question } from '@kakite/core/signing/disputes'
import { beganWith, longIn } from '@kakite/core/kept/talk'
import type { Body, Kind } from '@kakite/core/kept/thing'
import {
  AlarmClock,
  AtSign,
  Bell,
  Check,
  ChevronRight,
  Eye,
  Feather,
  Lightbulb,
  MessageSquareText,
  Repeat,
  Signature,
  StickyNote,
  Timer,
  UserRound,
  Users,
  Zap,
} from 'lucide-react'
import { CardMark } from '../../moments/card-head.tsx'
import { calledOn, isSend, standsLine, titleOf } from '@kakite/core/cards/says'
import { jobLine } from '@kakite/core/kept/job-line'
import { howItWent, toWhom } from '../../data/letter-goes.ts'
import { JobMark, NoteMark, TalkMark } from '../../parts/saved-mark.tsx'
import { timeOf } from '@kakite/core/when'
import { Go, useWhere } from '../../parts/which-window.tsx'

/** Only when it isn't where it should be. */
export const whatIsWrong = ({ waiting, stuck }: Mine) => {
  if (stuck) return `Only on this device. ${FAULTS[stuck].says}`
  return waiting ? 'Only on this device so far' : undefined
}

/** What it's about, in a line: a letter's first words after "Dear Maya,", and a list without its dashes. */
export function inOneLine(words: string) {
  const lines = words
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > 1 && lines[0]!.endsWith(',')) lines.shift()
  const [first = ''] = lines,
    listed = lines.filter((line) => line.startsWith('- '))
  return first.startsWith('- ') ? listed.map((line) => line.slice(2)).join(', ') : first
}

export function ThingLine({ thing }: { thing: Mine }) {
  const wrong = whatIsWrong(thing),
    { to, went } = thing.body as Body<'note'>,
    says = [toWhom({ to }), went ? howItWent(went) : to !== undefined && 'Not sent yet'].filter(Boolean).join('. ')
  return (
    <Go className="item" to={['library', thing.id]}>
      <NoteMark to={to} />
      <span>
        <b>{inOneLine(thing.words)}</b>
        {(wrong ?? says) && <small>{wrong ?? says}</small>}
      </span>
      <time dateTime={thing.madeAt}>{timeOf(thing.madeAt)}</time>
    </Go>
  )
}

/** A talk they kept: what came out of it, or what it began with. */
export function TalkLine({ thing }: { thing: Of<'talk'> }) {
  const { id, words, body, madeAt } = thing,
    long = longIn(body),
    began = beganWith(body)
  const people = body.people
    .map((person) => person.name)
    .filter(Boolean)
    .join(', ')
  const detail = [long, people && !words.includes(people) ? people : body.agreed?.short || (began && '“' + began + '”')]
    .filter(Boolean)
    .join(' · ')
  return (
    <Go className="item" to={['library', id]}>
      <TalkMark talk={body} />
      <span>
        <b>{words}</b>
        <small className="one-line">{whatIsWrong(thing) ?? detail}</small>
      </span>
      <time dateTime={madeAt}>{timeOf(madeAt)}</time>
    </Go>
  )
}

/** Something that was sent, or still waits. `of` is how many go out with it. */
export function CardLine({ card, in: place, of = 1 }: { card: MyCard; in: 'home' | 'library'; of?: number }) {
  if (place === 'library' && card.stands === 'sent' && isSend(card) && card.to.length)
    return (
      <Go className="item saved-letter" to={[place, card.id]}>
        <CardMark card={card} />
        <span>
          <b className="one-line" dir="auto">
            {card.to.map(calledOn).join(', ')}
          </b>
          <small className="one-line" dir="auto">
            {inOneLine(card.words)}
          </small>
        </span>
        <time dateTime={card.stoodAt}>{timeOf(card.stoodAt)}</time>
      </Go>
    )
  const isPlain = card.stands === 'waiting' || card.stands === 'sent'
  return (
    <Go className="item" to={[place, card.id]}>
      <CardMark card={card} />
      <span>
        <b>
          {titleOf(card)}
          {of > 1 && ` and ${of - 1} more`}
        </b>
        <small className="one-line">
          {card.doubt ? question(card.doubt) : isPlain ? inOneLine(card.words) : standsLine(card)}
        </small>
      </span>
      {place === 'home' ? (
        <ChevronRight size={20} aria-hidden />
      ) : (
        <time dateTime={card.stoodAt}>{timeOf(card.stoodAt)}</time>
      )}
    </Go>
  )
}

/** Something they asked for: how it goes, or what came of it. */
export function JobLine({ job, in: place }: { job: Job; in: 'home' | 'library' }) {
  const {
    inside: [selected],
  } = useWhere()
  const action = savedAction(job)
  const title = action?.says || askedNow(job)
  const detail = action
    ? [action.app, action.account, job.says !== title && job.says].filter(Boolean).join(' · ')
    : jobLine(job)
  return (
    <Go
      className={place === 'library' && !action ? 'item question-line' : 'item'}
      aria-current={selected === job.id ? 'true' : undefined}
      to={[place, job.id]}
    >
      <JobMark job={job} />
      <span>
        <b dir="auto">{inOneLine(title)}</b>
        <small className="one-line" dir="auto">
          {detail}
        </small>
      </span>
      {place === 'home' && <ChevronRight size={20} aria-hidden />}
    </Go>
  )
}

const MARKS: Record<Kind, typeof StickyNote> = {
  note: StickyNote,
  text: Signature,
  word: AtSign,
  voice: Feather,
  timer: Timer,
  alarm: AlarmClock,
  reminder: Bell,
  routine: Repeat,
  trick: Zap,
  talk: Users,
  phrase: MessageSquareText,
  person: UserRound,
  fact: Lightbulb,
  done: Check,
  lookout: Eye,
}
/** Anything of theirs, only to look at: a note, a text or a way of writing by its name, or a name they gave me. */
export function AnyLine({ thing: { kind, words, body, madeAt } }: { thing: Mine }) {
  const Mark = MARKS[kind],
    { name } = body as Partial<Body<'text'>>
  return (
    <div className="item">
      <span className="mark">
        <Mark size={21} aria-hidden />
      </span>
      <span>
        <b>{name ?? inOneLine(words)}</b>
        {name !== undefined && <small className="one-line">{words.split(/\s*\n\s*/).join(', ')}</small>}
      </span>
      <time dateTime={madeAt}>{timeOf(madeAt)}</time>
    </div>
  )
}
