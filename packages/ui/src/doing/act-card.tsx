'use client'

import { Check, ChevronDown } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import type { Act, Field, Path, WentHow } from '@app/core/connected/act'
import { changeAct, doAct } from '@app/core/connected/api'
import { MOMENT, movedTo, onTheirWall } from '@app/core/connected/moment'
import { labelIn, titleIn } from '@app/core/connected/said'
import type { Language } from '@app/core/i18n'
import { type ConnectedWords, connectedWords } from '@app/core/i18n/connected'
import { AppLogo } from '../connected/app-logo'
import { ConnectAgain } from '../connected/connect-again'
import { Button, buttonLook, TextButton, textButtonLook } from '../components/button'
import { MarkedBox } from '../components/marked-box'
import { useDevice } from '../frame/device'
import { DateHole, PickHole, WordsHole } from './hole'
import { ActKey, Keys, runs } from './keys'
import type { CardProps } from './task-card'

const keyOf = (path: Path) => JSON.stringify(path)
const MOST_SAID = 160

/** Where they are, for moments that carry a zone. */
const theirZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** A wrong year would never be seen if it weren't said. */
const dayShown = (day: string, language: Language) => {
  const at = new Date(`${day}T12:00:00`)
  const isThisYear = at.getFullYear() === new Date().getFullYear()
  return new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', ...(isThisYear ? {} : { year: 'numeric' }) }).format(at)
}
const timeShown = (time: string, language: Language) => new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(new Date(`2000-01-01T${time}:00`)).replaceAll(' ', '\u00A0')
const momentShown = (moment: string, language: Language) => {
  if (!MOMENT.test(moment)) return moment
  const { day, time } = onTheirWall(moment, theirZone())
  return [dayShown(day, language), time && timeShown(time, language)].filter(Boolean).join(', ')
}

/** What it was, beside what it will be: the day isn't said again when only the time moves. */
const wasShown = (was: string, text: string, language: Language) => {
  if (!MOMENT.test(was) || !MOMENT.test(text)) return momentShown(was, language)
  const [before, after] = [onTheirWall(was, theirZone()), onTheirWall(text, theirZone())]
  return before.time && before.day === after.day ? timeShown(before.time, language) : momentShown(was, language)
}

type Now = 'none' | 'doing' | WentHow['how'] | 'offline'

/** One thing about to happen in one of their apps, whichever app it is. Every value that will be sent stands here, and nothing is until they press. */
export function ActCard({ plan, language, act, look, checked, ways, isDone: wasDone = false }: CardProps<'act'>) {
  const { base } = useDevice()
  const words = connectedWords(language)
  const { card } = words
  const { app, press } = plan
  const title = titleIn(plan.title, app.name, words.said)
  const [now, setNow] = useState<Now>(wasDone ? 'done' : 'none')
  const [link, setLink] = useState<string>()
  /** What they typed that our server hasn't checked yet, by its place. */
  const [typed, setTyped] = useState<ReadonlyMap<string, { path: Path; text: string }>>(new Map())
  const [problem, setProblem] = useState<string>()
  /** The card as our server has it by now, for a press that comes right after a change. */
  const latest = useRef(plan)
  const waiting = useRef(typed)
  const line = useRef<Promise<unknown>>(Promise.resolve())
  const isDone = now === 'done'
  const isMaybeDone = now === 'unsure' || now === 'offline'

  const hold = (next: ReadonlyMap<string, { path: Path; text: string }>) => {
    waiting.current = next
    setTyped(next)
  }
  const write = (path: Path, text: string) => {
    setProblem(undefined)
    if (now !== 'doing') setNow('none')
    hold(new Map(waiting.current).set(keyOf(path), { path, text }))
  }
  /** One after another, or the second would be checked against a card without the first. True when all of it is on the card. */
  const settle = async () => {
    for (const [key, { path, text }] of waiting.current) {
      const changed = await changeAct({ base, seal: latest.current.seal, path, text }).catch(() => undefined)
      // They went on typing in the same place meanwhile.
      if (waiting.current.get(key)?.text !== text) return false
      const rest = new Map(waiting.current)
      rest.delete(key)
      hold(rest)
      if (!changed || !('act' in changed)) {
        setProblem(changed ? card.wrong(app.name) : card.notChanged)
        return false
      }
      latest.current = changed.act
      act.changePlan(changed.act)
    }
    return true
  }
  const settled = () => (line.current = line.current.then(settle, settle)) as Promise<boolean>
  const change = (path: Path, text: string) => {
    write(path, text)
    void settled()
  }

  const run = async () => {
    if (now === 'doing' || isDone) return
    const isAgain = isMaybeDone || now === 'late'
    setNow('doing')
    setProblem(undefined)
    // What stands on the card is what's sent, so a change that didn't make it stops here.
    if (!(await settled())) return setNow('none')
    const went = await doAct({ base, seal: latest.current.seal, isAgain }).catch(() => undefined)
    setNow(went?.how ?? 'offline')
    setLink(went?.link)
    if (went?.how === 'done') act.done(saidOf(latest.current, title.text))
  }

  const main = plan.fields.filter(({ isUsual }) => !isUsual)
  const long = main.filter(({ role }) => role === 'long')
  const rows = main.filter(({ role }) => role !== 'long')
  const usual = plan.fields.filter(({ isUsual }) => isUsual)
  const row = (field: Field) => (
    <ValueRow key={keyOf(field.path)} field={field} text={typed.get(keyOf(field.path))?.text ?? field.text} app={app.name} words={words} language={language} isLocked={isDone || now === 'doing'} onChange={(text) => change(field.path, text)} />
  )
  const leads = look === 'primary'
  const said = isDone ? (
    <span className={`inline-flex items-center gap-2 font-semibold ${leads ? 'text-reading' : ''}`}>
      <Check aria-hidden strokeWidth={3} className="size-4.5 flex-none text-accent" /> {card.done[press]}
    </span>
  ) : (
    (problem ?? (now === 'offline' ? card.offline : now === 'none' || now === 'doing' ? undefined : card.went[now](app.name)))
  )
  /** The thing itself where the app says which page it's on, and the app where it doesn't. */
  const place = link ?? app.site
  /** Once it's done, the Mac's own key asks for the next thing instead. */
  const isKey = leads && !isDone
  const goThere = place && (
    <a href={place} target="_blank" rel="noreferrer" className={leads ? `${buttonLook.primary} px-5 sm:px-6` : textButtonLook} {...(isKey ? runs(look) : {})}>
      {(link ? card.openIn : card.lookIn)(app.name)} {isKey && <ActKey />}
    </a>
  )

  return (
    <>
      <div className={`flex items-center gap-3.5 ${leads ? 'act-head' : ''}`}>
        <AppLogo slug={app.slug} name={app.name} className={leads ? 'size-11' : 'size-9'} />
        <div className="min-w-0">
          <h3 lang={title.isTheirs ? 'en' : undefined} className={`${leads ? 'text-title' : 'text-card'} font-semibold text-balance`}>
            {title.text}
          </h3>
          <span className="block text-body text-ink-quiet">{app.name}</span>
        </div>
      </div>
      {rows.length > 0 && <dl className="fill act-fill mt-4">{rows.map(row)}</dl>}
      {long.map((field) => {
        const text = typed.get(keyOf(field.path))?.text ?? field.text
        const label = labelIn(field.label, words.said)
        return (
          // Checked when they leave it, not at every letter.
          <div key={keyOf(field.path)} onBlur={() => void settled()} className="mt-4 [&_.marked-box]:mt-0.5 [&_.marked-box]:text-card">
            <span lang={label.isTheirs ? 'en' : undefined} aria-hidden className="block text-body text-ink-quiet">
              {label.text}
            </span>
            <MarkedBox name={label.text} value={text} isLocked={isDone || now === 'doing' || field.box === 'fixed'} onChange={(next) => write(field.path, next)} />
            {text === field.text && <Notes field={field} app={app.name} words={words} language={language} />}
          </div>
        )
      })}
      {usual.length > 0 && (
        <details className="group mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-body font-semibold text-ink-quiet hover:text-ink [&::-webkit-details-marker]:hidden">
            {card.rest} <ChevronDown aria-hidden className="size-4.5 transition-transform duration-touch group-open:rotate-180" />
          </summary>
          <dl className="fill act-fill act-fill-small mt-1">{usual.map(row)}</dl>
        </details>
      )}
      <Keys look={look} checked={!isDone && checked} ways={ways} said={said}>
        {isDone ? (
          goThere
        ) : isMaybeDone ? (
          <>
            {goThere}
            {/* It may have happened. So it's never the key that leads, and never one of those pressed along with the others. */}
            <TextButton onClick={() => void run()}>{card.again[press]}</TextButton>
          </>
        ) : now === 'ended' ? (
          <ConnectAgain app={app} language={language} onReady={() => setNow('late')} look={leads ? 'primary' : undefined} />
        ) : (
          <Button look={look} onClick={() => void run()} className="px-5 sm:px-6" {...runs(look)}>
            {now === 'doing' ? card.pressing[press] : card.press[press]} {leads && <ActKey />}
          </Button>
        )}
      </Keys>
    </>
  )
}

/** For what's kept beside their words: what was done, where, and to whom. */
const saidOf = ({ app, fields }: Act, title: string) => {
  const values = fields.filter(({ role, isUsual, named }) => !isUsual && (role !== 'code' || named)).map(({ text, named }) => (named ?? text).slice(0, MOST_SAID))
  return `${app.name}: ${[title, ...values].join(', ')}`
}

type ValueProps = { field: Field; app: string; words: ConnectedWords; language: Language }

/** What's there now, and where a value came from that they didn't sign themselves. */
function Notes({ field: { origin, pieces, apps, was, role, named, isUsual, text }, app, words: { card }, language }: ValueProps) {
  const few = pieces.length > 0 ? pieces.map((piece) => `“${piece.slice(0, MOST_SAID)}”`).join(', ') : undefined
  const notes: ReactNode[] = [
    was && card.was(role === 'when' ? wasShown(was, text, language) : was),
    // A name says more than where its code stood.
    role === 'code' ? !named && text && card.onlyTheirs(app) : !isUsual && origin !== 'signed' && origin !== 'typed' && card.from[origin](few, apps && new Intl.ListFormat(language).format(apps)),
  ].filter(Boolean)
  return notes.map((note, at) => (
    <span key={at} className="fill-note">
      {note}
    </span>
  ))
}

function ValueRow({ field, text, isLocked, onChange, ...rest }: ValueProps & { text: string; isLocked: boolean; onChange: (text: string) => void }) {
  const { role, box, origin, options = [], named, isUsual } = field
  const { words: { card, said }, language } = rest
  const { text: label, isTheirs } = labelIn(field.label, said)
  /** Somebody they never named, or something that's in nothing they said: it asks to be looked at. */
  const look = !isUsual && (origin === 'nowhere' || (role === 'goes' && origin !== 'signed' && origin !== 'typed')) ? 'fact' : 'plain'
  const isDated = role === 'when' && MOMENT.test(text)
  const { day, time } = isDated ? onTheirWall(text, theirZone()) : { day: '', time: undefined }
  const yesNo = [
    { id: 'true', name: card.yes },
    { id: 'false', name: card.no },
  ]
  const shown = isDated ? momentShown(text, language) : box === 'yes-no' ? (text === 'true' ? card.yes : card.no) : text || <span className="text-ink-quiet">{card.empty}</span>
  const value =
    role === 'code' ? (
      (named ?? <span className="text-ink-quiet">{text}</span>)
    ) : isLocked || box === 'fixed' ? (
      <span lang="en" className={look === 'fact' ? 'worth-a-look' : ''}>
        {shown}
      </span>
    ) : isDated ? (
      <>
        <DateHole look={look} type="date" name={label} value={day} shown={dayShown(day, language)} onChange={(next) => next && onChange(movedTo(text, { day: next, time }, theirZone()))} />
        {time && (
          <>
            {', '}
            <DateHole look={look} type="time" name={label} value={time} shown={timeShown(time, language)} onChange={(next) => next && onChange(movedTo(text, { day, time: next }, theirZone()))} />
          </>
        )}
      </>
    ) : box === 'yes-no' || box === 'pick' ? (
      <PickHole look={look} name={label} value={text} options={box === 'pick' ? options.map((id) => ({ id, name: id })) : yesNo} onChange={onChange} />
    ) : text ? (
      <WordsHole look={look} name={label} value={text} onChange={onChange} />
    ) : (
      shown
    )
  return (
    <div className="fill-row">
      <dt lang={isTheirs ? 'en' : undefined}>{label}</dt>
      <dd>
        {value}
        {text === field.text && <Notes field={field} {...rest} />}
      </dd>
    </div>
  )
}
