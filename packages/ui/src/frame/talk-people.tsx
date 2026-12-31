// Who's in a talk, by name and colour: the same with somebody in front of you, and in a call.
import type { Fault } from '@kakite/core/faults'
import { nameOf, saidBy, SOMEONE, type How, type Person } from '@kakite/core/talk/people'
import type { Line, Talk, TalkNow, Theirs } from '@kakite/core/talk/talk'
import { Check, Hand, X } from 'lucide-react'
import { useId, useState, type CSSProperties } from 'react'
import { typeHere } from '../parts/focus.ts'
import { Button } from '../parts/button.tsx'
import { Task } from '../parts/window.tsx'

const COLOURS = 8
export const HOW: Record<How, string> = {
  shouting: 'shouting',
  crying: 'crying',
  laughing: 'laughing',
  joking: 'maybe joking',
  angry: 'maybe angry',
}
/** Their colour. It comes again after eight people, and the name doesn't. */
export const colourOf = (person: Person | undefined) =>
  person ? ({ '--who': `var(--who-${((person.n - 1) % COLOURS) + 1})` } as CSSProperties) : undefined
export const Dot = ({ person }: { person: Person }) => (
  <i className="who-face" style={colourOf(person)} aria-hidden>
    {person.name && !person.isMe ? [...person.name][0]?.toUpperCase() : person.n}
  </i>
)

/** Who is meant, and what's asked about them: who this is, or who said this. */
export type AsksWho = { person: Person } | { lines: readonly Theirs[] }
/** Said by the same one as what stands above it, so the name isn't said again. */
export const isGoingOn = (line: Theirs, above: Line | undefined) =>
  above?.by === 'them' &&
  !line.how &&
  (line.name
    ? above.name === line.name && line.name !== SOMEONE
    : line.voice !== undefined && line.voice !== 'someone' && above.voice === line.voice)
const together = (lines: readonly Line[], from: string) => {
  const at = lines.findIndex(({ id }) => id === from),
    end = lines.findIndex((one, i) => i > at && !(one.by === 'them' && isGoingOn(one, lines[i - 1])))
  return lines.slice(at, end < 0 ? undefined : end).filter((one): one is Theirs => one.by === 'them')
}

/** Everybody whose voice is known. Whoever talks right now is lit. */
export function Everybody({
  now: { people, lines },
  ask,
}: {
  now: TalkNow
  ask?: ((who: AsksWho) => void) | undefined
}) {
  if (!people.length) return null
  const last = lines.findLast((one): one is Theirs => one.by === 'them'),
    talks = last?.isDraft ? last.voice : undefined
  return (
    <ul className="talk-people" aria-label="Who’s here">
      {people.map((one) => (
        <li key={one.id} data-on={one.id === talks ? '' : undefined}>
          <button type="button" disabled={!ask} title={ask && 'Who is this?'} onClick={() => ask?.({ person: one })}>
            <Dot person={one} />
            {nameOf(one)}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Above the words: who, and how. Pressed, it can be put right. */
export function SaidBy({
  talk,
  now,
  line,
  ask,
  showsHow,
}: {
  talk: Talk
  now: Pick<TalkNow, 'people' | 'who'>
  line: Theirs
  ask?: ((who: AsksWho) => void) | undefined
  showsHow: boolean
}) {
  const its = now.people.length > 1 || line.name ? saidBy(now, line) : undefined,
    how = showsHow ? line.how : undefined
  if (!its && !how) return null
  return (
    <span className="said-by" style={colourOf(its?.person)}>
      {its &&
        (ask ? (
          <button
            type="button"
            title="Who said this?"
            onClick={() => ask({ lines: together(talk.now.lines, line.id) })}
          >
            {its.name}
          </button>
        ) : (
          <b>{its.name}</b>
        ))}
      {how && <i>{HOW[how]}</i>}
    </span>
  )
}

type Whose = {
  talk: Talk
  people: readonly Person[]
  asked: AsksWho
  close: () => void
  /** Names they've taught it. */ names: readonly string[]
}
export const whoAsks = (asked: AsksWho) => ('lines' in asked ? 'Who said this?' : `Who is ${nameOf(asked.person)}?`)
export const WhoIs = ({ asked, ...its }: Omit<Whose, 'asked'> & { asked: AsksWho | undefined }) =>
  asked && (
    <Task title={whoAsks(asked)} open close={its.close}>
      <WhoIsIt asked={asked} {...its} />
    </Task>
  )
/** The same without a sheet of its own, for beside a call. */
export function WhoIsIt({ talk, people, asked, close: shut, names }: Whose) {
  const [typed, setTyped] = useState(''),
    [left, setLeft] = useState<readonly string[]>([]),
    list = useId()
  if ('lines' in asked) {
    const { lines } = asked,
      meant = lines.filter(({ id }) => !left.includes(id)),
      fix = (id: number | undefined) => {
        talk.was(
          meant.map((one) => one.id),
          id,
        )
        shut()
      }
    return (
      <>
        {lines.length > 1 ? (
          <div className="who-which" role="group" aria-label="Which of it">
            {lines.map(({ id, words }) => (
              <button
                key={id}
                type="button"
                role="checkbox"
                aria-checked={!left.includes(id)}
                onClick={() => setLeft(left.includes(id) ? left.filter((one) => one !== id) : [...left, id])}
              >
                <Check size={18} aria-hidden />
                <span dir="auto">{words}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="who-words" dir="auto">
            {lines[0]?.words}
          </p>
        )}
        <div className="who-list">
          {people.map((one) => (
            <button
              key={one.id}
              type="button"
              className="item bare"
              disabled={!meant.length}
              aria-pressed={one.id === lines[0]?.voice}
              onClick={() => fix(one.id)}
            >
              <Dot person={one} />
              <span>
                <b>{nameOf(one)}</b>
              </span>
            </button>
          ))}
          <button type="button" className="item bare" disabled={!meant.length} onClick={() => fix(undefined)}>
            <i className="who-face none" aria-hidden>
              +
            </i>
            <span>
              <b>Somebody else</b>
            </span>
          </button>
        </div>
      </>
    )
  }
  const { person } = asked,
    others = people.filter(({ id }) => id !== person.id)
  return (
    <>
      <form
        className="field who-type"
        onSubmit={(sent) => {
          sent.preventDefault()
          if (typed.trim()) talk.name(person.id, { name: typed.trim() })
          shut()
        }}
      >
        <input
          aria-label="Their name"
          placeholder="Their name"
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          list={list}
          value={typed}
          ref={typeHere}
          onChange={(now) => setTyped(now.target.value)}
        />
        <datalist id={list}>
          {names.map((one) => (
            <option key={one} value={one}>
              {one}
            </option>
          ))}
        </datalist>
        <Button type="submit" disabled={!typed.trim()}>
          Save
        </Button>
      </form>
      <div className="who-list">
        {others.map((one) => (
          <button
            key={one.id}
            type="button"
            className="item bare"
            onClick={() => {
              talk.same(one.id, person.id)
              shut()
            }}
          >
            <Dot person={one} />
            <span>
              <b>The same as {nameOf(one)}</b>
            </span>
          </button>
        ))}
        <button
          type="button"
          className="item bare"
          onClick={() => {
            talk.name(person.id, { isMe: true })
            shut()
          }}
        >
          <i className="who-face none" aria-hidden>
            <Hand size={18} />
          </i>
          <span>
            <b>That’s me</b>
            <small>I won’t sign your own voice to you.</small>
          </span>
        </button>
      </div>
      <p className="tip">I forget the voice when this talk ends, and the name with the words.</p>
    </>
  )
}

const MINUTE = 60_000
/** "The last 4 minutes". */
export const howLong = (since: number) => {
  const minutes = Math.max(1, Math.round((Date.now() - since) / MINUTE))
  return minutes === 1 ? 'The last minute' : `The last ${minutes} minutes`
}
export const LOST_NOT = 'It says “not” somewhere, and this doesn’t.'
export const whyMissed = ({ why, isForgetting }: { why?: Fault | undefined; isForgetting: boolean }) =>
  why
    ? why.code === 'no-internet'
      ? 'No internet, so I can’t make it short.'
      : why.code === 'sign-in-first' || why.code === 'your-day-used'
        ? why.says
        : 'I can’t make it short right now.'
    : isForgetting
      ? 'Nothing from this talk is kept, so I can’t go back.'
      : 'Nobody has said anything yet.'

/** The talk goes on under it, in words. */
export function WhatYouMissed({ talk, now: { missed, isForgetting } }: { talk: Talk; now: TalkNow }) {
  if (!missed) return null
  return (
    <div className="talk-missed" role="status">
      <small>{howLong(missed.since)}</small>
      <p>
        {missed.is === 'here'
          ? missed.words
          : missed.is === 'reading'
            ? 'One moment'
            : whyMissed({ why: missed.why, isForgetting })}
      </p>
      {missed.is === 'here' && missed.lostNot && <small>{LOST_NOT}</small>}
      {missed.is === 'not' && missed.why && (
        <div className="gap">
          <Button onClick={talk.missed}>Try again</Button>
          <Button look="plain" onClick={talk.lastWords}>
            Sign the last words
          </Button>
        </div>
      )}
      <button type="button" className="shuts" aria-label="Close" onClick={talk.knowsIt}>
        <X size={20} aria-hidden />
      </button>
    </div>
  )
}
