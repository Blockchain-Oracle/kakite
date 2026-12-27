'use client'

import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { localTime } from '@app/core/doing/api'
import { calendarFile, type Dated, googleCalendarLink, titleOf } from '@app/core/doing/calendar'
import { EVERY, type Every, type Plan, type PlanOf } from '@app/core/doing/contract'
import type { Language } from '@app/core/i18n'
import { type DoingWords, doingWords } from '@app/core/i18n/doing'
import { frontWords } from '@app/core/i18n/front'
import { memoryWords } from '@app/core/i18n/memory'
import { waitingWords } from '@app/core/i18n/waiting'
import { asTheirs } from '@app/core/memory/api'
import type { Line } from '@app/core/memory/contract'
import { keepLines } from '@app/core/memory/store'
import type { Planned } from '@app/core/waiting/contract'
import { onThen } from '@app/core/waiting/planned'
import { Button, buttonLook, TextButton } from '../components/button'
import { MarkedBox } from '../components/marked-box'
import { type Added, useDevice } from '../frame/device'
import { CARD_SEEN, keepNow, keptNow } from '../hooks/use-kept'
import { rememberAgain } from '../hooks/use-memory'
import { Rests } from '../kept/asked'
import { AppOffer } from '../waiting/app-offer'
import type { SentenceAct } from '../signing/sentence'
import type { TaskView } from '../signing/view'
import { LookedIn } from '../connected/doing-line'
import { ActCard } from './act-card'
import { FillCard } from './fill-card'
import { DateHole, PickHole, WordsHole } from './hole'
import { Holes } from './holes'
import { ActKey, KEY_ROW, Keys, type Look, ONE, RAN, RUNS, runs } from './keys'
import { RunCard } from './run-card'

const COPIED_FOR_MS = 2_000
/** The answer is what they came for, so it's the biggest thing there. A long one is for reading. */
const LONG_ANSWER = 180
const SMALL_LINK = 'inline-flex min-h-11 items-center px-2 text-body font-semibold underline decoration-1 underline-offset-4 hover:text-accent'

/** What a card may do to its sentence. */
export type TaskAct = Pick<SentenceAct, 'writeInstead' | 'changePlan' | 'done' | 'lookAgain' | 'lookOnTheWeb' | 'askAgain' | 'signIt' | 'askMore'>
export type CardProps<Kind extends Plan['kind']> = { plan: PlanOf<Kind>; id: string; language: Language; words: DoingWords; act: TaskAct; look: Look; checked?: ReactNode; ways?: ReactNode; /** It was done before they came back to it. */ isDone?: boolean }

type TaskCardProps = { id: string; task: TaskView; language: Language; act: TaskAct; onClear: () => void; clear: string; /** The way back to their words. Not there if it was never a sentence of theirs. */ instead?: string; /** How sure the reading is. */ checked: ReactNode }

const knowsHow = () => keepNow('device', CARD_SEEN, 'yes')

/** What you asked for, as one sentence you can check at a glance. Nothing happens until you press its own key. */
export function TaskCard({ id, task, language, act, onClear, clear, instead, checked }: TaskCardProps) {
  const words = doingWords(language)
  const { plan } = task
  /** Said under their first card. It stays put on that one, so nothing moves while they do it. */
  const [isFirst] = useState(() => !keptNow('device', CARD_SEEN))
  if (!plan) return null
  const ways = (
    <span className="flex grow justify-between max-sm:-mx-2 max-sm:basis-full">
      {instead && !task.isDone && <TextButton onClick={act.writeInstead}>{instead}</TextButton>}
      <TextButton onClick={onClear} className="ml-auto">{clear}</TextButton>
    </span>
  )
  const hasWords = plan.kind !== 'find' && plan.kind !== 'open'
  const card = {
    id,
    language,
    words,
    act: {
      ...act,
      changePlan: (next: Plan, at?: number) => {
        knowsHow()
        act.changePlan(next, at)
      },
      done: (did: string) => {
        knowsHow()
        act.done(did)
      },
    },
    checked: (
      <>
        {checked}
        {isFirst && hasWords && <p className="mt-1.5 text-body text-ink-quiet">{words.changeTip}</p>}
      </>
    ),
    ways,
    toldBy: task.toldBy,
  }
  if (task.more?.length) return <Several {...card} plans={[plan, ...task.more]} />
  if (plan.kind === 'find') return <AnswerCard {...card} look="primary" plan={plan} task={task} />
  return <OneThing {...card} look="primary" plan={plan} isDone={task.isDone} />
}

type OneProps = Omit<CardProps<'open'>, 'plan'> & { plan: Plan; /** The kept lines it rests on. */ toldBy?: readonly Line[] }

function OneThing({ plan, ...card }: OneProps) {
  if (plan.kind === 'message') return <MessageCard {...card} plan={plan} />
  if (plan.kind === 'open') return <OpenCard {...card} plan={plan} />
  if (plan.kind === 'remember') return <RememberCard {...card} plan={plan} />
  if (plan.kind === 'run') return <RunCard {...card} plan={plan} />
  if (plan.kind === 'act') return <ActCard {...card} plan={plan} />
  if (plan.kind === 'fill') return <FillCard {...card} plan={plan} />
  return plan.kind === 'reminder' || plan.kind === 'event' ? <DatedCard {...card} plan={plan} /> : null
}

/** A day that wasn't signed is picked first. */
const isReady = (plan: Plan) => !('day' in plan) || plan.day !== null

/** They asked for more than one thing in a breath. A line for each, and where it can, one key for all of them. */
function Several({ plans, id, words, act, checked, ways, ...card }: Omit<OneProps, 'plan' | 'look'> & { plans: Plan[] }) {
  const { actKey } = useDevice()
  const [done, setDone] = useState<readonly number[]>([])
  const list = useRef<HTMLUListElement>(null)
  const next = plans.findIndex((_, at) => !done.includes(at))
  const doAll = () => list.current?.querySelectorAll<HTMLElement>(`[${ONE}]:not(:disabled):not([${RAN}])`).forEach((key) => key.click())
  return (
    <>
      {/* It's about all of them, so it stands above all of them. */}
      <div className="mb-5 *:mt-0! empty:hidden">{checked}</div>
      <ul ref={list} className="grid gap-5">
        {plans.map((plan, at) => (
          <li key={at} className="border-t border-studio pt-5 first:border-0 first:pt-0 [&_.marked-box]:mt-1 [&_.marked-box]:text-card [&_p]:text-card">
            <OneThing
              {...card}
              id={`${id}-${at}`}
              words={words}
              look={!actKey && at === next ? 'primary' : 'quiet'}
              plan={plan}
              act={{
                ...act,
                changePlan: (changed) => act.changePlan(changed, at),
                done: (did) => {
                  setDone((before) => [...before, at])
                  act.done(did)
                },
              }}
            />
          </li>
        ))}
      </ul>
      <div className={`${KEY_ROW} gap-y-3 ${actKey ? 'keys-stay mt-3' : 'mt-6'}`}>
        {actKey && next !== -1 && (
          <Button look="primary" onClick={doAll} disabled={!plans.every(isReady)} {...{ [RUNS]: '' }}>
            {words.doAll} <ActKey />
          </Button>
        )}
        {ways}
      </div>
    </>
  )
}

const Note = ({ children }: { children: ReactNode }) => <p className="mt-3 text-body text-pretty text-ink-quiet">{children}</p>

const dayShown = (day: string, language: Language) => new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00:00`))
/** "3:00 PM" stays on one line. */
const timeShown = (time: string, language: Language) =>
  new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(new Date(`2000-01-01T${time}:00`)).replaceAll(' ', '\u00A0')

/** Most of them are for one of these, so it takes one press before any picker. */
const QUICK = { days: [0, 1, 2], times: ['09:00', '13:00', '18:00'] } as const
const CHIP = 'min-h-11 cursor-pointer rounded-full bg-blush px-4 text-body font-semibold transition-colors duration-touch first-letter:uppercase hover:bg-studio'

type QuickProps = { plan: Dated; language: Language; onPick: (part: Partial<Dated>) => void }

/** What they didn't sign, a day before a time. */
function Quick({ plan: { day, time }, language, onPick }: QuickProps) {
  const [now] = useState(() => new Date())
  const [today = '', clock = ''] = localTime(now).split('T')
  const options = day
    ? QUICK.times.filter((at) => day !== today || at > clock).map((at) => ({ id: at, name: timeShown(at, language), pick: { time: at } }))
    : QUICK.days.map((ahead) => {
        const [id = ''] = localTime(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead)).split('T')
        const name = ahead < 2 ? new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(ahead, 'day') : new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(`${id}T12:00:00`))
        return { id, name, pick: { day: id } }
      })
  if ((day && time) || options.length === 0) return null
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {options.map(({ id, name, pick }) => (
        <button key={id} type="button" onClick={() => onPick(pick)} className={CHIP}>
          {name}
        </button>
      ))}
    </div>
  )
}

/** What's already in their calendar at that time, if it may look there. */
function useAlreadyOn(plan: Dated) {
  const { apps } = useDevice()
  const [seen, setSeen] = useState<{ day: string; planned: readonly Planned[] }>()
  const { kind, day, time } = plan
  const planned = kind === 'event' && apps?.isOn.calendar ? apps.planned : undefined
  useEffect(() => {
    if (!planned || !day) return
    let isHere = true
    planned({ from: day, to: day }).then(
      (all) => isHere && setSeen({ day, planned: all ?? [] }),
      () => {},
    )
    return () => void (isHere = false)
  }, [planned, day])
  return time && seen?.day === day && plan.kind === 'event' ? onThen(seen.planned, { time, minutes: plan.minutes }) : undefined
}

function DatedCard({ plan, id, language, words, act, look, checked, ways }: CardProps<'reminder' | 'event'>) {
  const device = useDevice()
  const [said, setSaid] = useState<string>()
  const dayBox = useRef<HTMLInputElement>(null)
  const { day, time, every } = plan
  const alreadyOn = useAlreadyOn(plan)
  const change = (part: Partial<Dated>) => {
    setSaid(undefined)
    setAdded(undefined)
    act.changePlan({ ...plan, ...part } as Dated)
  }
  const didIt = (says?: string) => {
    setSaid(says)
    if (day) act.done(`${words.did[plan.kind]}: ${titleOf(plan)}, ${dayShown(day, language)}${time ? `, ${timeShown(time, language)}` : ''}`)
  }
  const save = () => {
    if (!day) return dayBox.current?.showPicker()
    const url = URL.createObjectURL(new Blob([calendarFile({ ...plan, day }, id)], { type: 'text/calendar;charset=utf-8' }))
    Object.assign(document.createElement('a'), { href: url, download: `${titleOf(plan)}.ics` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    didIt(words.saved)
  }
  const [added, setAdded] = useState<Added | 'adding' | 'undone'>()
  const put = async () => {
    if (!day) return dayBox.current?.showPicker()
    if (!device.addDated || added === 'adding') return
    setAdded('adding')
    const next = await device.addDated({ ...plan, day }).catch((): Added => ({ how: 'failed' }))
    setAdded(next)
    if (next.how === 'added') didIt()
  }
  const often = [{ id: 'once' as const, name: words.once }, ...EVERY.map((one) => ({ id: one, name: words.every[one] }))]

  return (
    <>
      <Holes
        sentence={words[every ? (`${plan.kind}Every` as const) : plan.kind]}
        fill={{
          what: <WordsHole name={words.holes.what} value={plan.what} onChange={(what) => change({ what })} />,
          day: <DateHole ref={dayBox} type="date" name={words.holes.day} value={day} shown={day ? dayShown(day, language) : words.missing.day} onChange={(next) => change({ day: next })} />,
          time: <DateHole type="time" name={words.holes.time} value={time} shown={time ? timeShown(time, language) : words.missing.time} onChange={(next) => change({ time: next })} />,
          every: every && <PickHole<Every | 'once'> name={words.holes.every} value={every} options={often} onChange={(next) => change({ every: next === 'once' ? null : next })} />,
        }}
      />
      {plan.kind === 'event' && plan.place && (
        <div className="mt-3 [&_p]:text-reading">
          <Holes sentence={words.place} fill={{ place: <WordsHole name={words.holes.place} value={plan.place} onChange={(place) => act.changePlan({ ...plan, place })} /> }} />
        </div>
      )}
      <Quick plan={plan} language={language} onPick={change} />
      {day && !time && <Note>{words.allDay}</Note>}
      {alreadyOn?.time && <Note>{waitingWords(language).alreadyOn(alreadyOn.title, timeShown(alreadyOn.time, language))}</Note>}
      {device.addDated ? (
        <Keys look={look} checked={checked} ways={ways} said={<AddedNote kind={plan.kind} added={added} words={words} onUndone={() => setAdded('undone')} />}>
          <Button look={look} onClick={() => void put()} disabled={typeof added === 'object' && added.how === 'added'} className="px-5 sm:px-6" {...runs(look)}>
            {day ? words.addTo[plan.kind] : words.pickDay} {look === 'primary' && <ActKey />}
          </Button>
        </Keys>
      ) : (
        <Keys look={look} checked={checked} ways={ways} said={said}>
          <Button look={look} onClick={save} className="px-5 sm:px-6">
            {day ? words.add : words.pickDay}
          </Button>
          {day && (
            <a href={googleCalendarLink({ ...plan, day })} target="_blank" rel="noreferrer" onClick={() => didIt(words.savedInGoogle)} className={SMALL_LINK}>
              {words.google}
            </a>
          )}
        </Keys>
      )}
    </>
  )
}

type AddedNoteProps = { kind: 'reminder' | 'event'; added?: Added | 'adding' | 'undone'; words: DoingWords; onUndone: () => void }

/** What became of it, and the way back while there is one. */
function AddedNote({ kind, added, words, onUndone }: AddedNoteProps) {
  const { openPane } = useDevice()
  if (!added) return null
  if (added === 'adding') return words.adding
  if (added === 'undone') return words.undone
  if (added.how === 'failed') return words.notAdded
  if (added.how === 'notAllowed')
    return (
      <>
        {words.refused[kind]} {openPane && <TextButton onClick={() => openPane(kind === 'reminder' ? 'reminders' : 'calendar')}>{words.openSettings}</TextButton>}
      </>
    )
  return (
    <>
      <span className="font-semibold">{words.added[kind]}</span>
      {added.open && <TextButton onClick={added.open}>{words.show}</TextButton>}
      {added.undo && <TextButton onClick={() => void added.undo?.().then((isGone) => isGone && onUndone())}>{words.undo}</TextButton>}
    </>
  )
}

const never = () => () => {}
/** A phone hands words straight to any app on it. A laptop has email. */
const canShare = () => 'share' in navigator && matchMedia('(pointer: coarse)').matches

function MessageCard({ plan, words, act, look, checked, ways }: CardProps<'message'>) {
  const device = useDevice()
  const { to, subject, text } = plan
  const [said, setSaid] = useState<string>()
  const [isCopied, setIsCopied] = useState(false)
  const shares = useSyncExternalStore(never, canShare, () => false)
  const didIt = (says?: string) => {
    setSaid(says)
    act.done(`${words.did.message}: ${text}`)
  }
  const copy = () =>
    void device.copy(text).then(() => {
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
    })
  const mail = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`

  return (
    <>
      <div className="[&_p]:text-card">
        <Holes sentence={to ? words.message : words.messageToNobody} fill={{ to: to && <WordsHole name={words.holes.to} value={to} onChange={(next) => act.changePlan({ ...plan, to: next })} /> }} />
      </div>
      <MarkedBox name={words.holes.text} value={text} onChange={(next) => act.changePlan({ ...plan, text: next })} />
      <Keys look={look} checked={checked} ways={ways} said={said}>
        {shares ? (
          <Button look={look} onClick={() => void navigator.share({ text }).then(() => didIt(), () => {})} className="px-5">
            {words.share}
          </Button>
        ) : (
          <a href={mail} onClick={() => didIt(words.emailed)} className={`${buttonLook[look]} px-5 sm:px-6`} {...runs(look, said !== undefined)}>
            {words.email} {look === 'primary' && <ActKey />}
          </a>
        )}
        {shares && (
          <a href={mail} onClick={() => didIt(words.emailed)} className={SMALL_LINK}>
            {words.email}
          </a>
        )}
        <TextButton onClick={copy}>{isCopied ? words.copied : words.copy}</TextButton>
      </Keys>
    </>
  )
}

function AnswerCard({ plan, task, language, words, act, look, checked, ways }: CardProps<'find'> & { task: TaskView }) {
  const device = useDevice()
  const { answer, answering } = task
  const [isCopied, setIsCopied] = useState(false)
  const copy = () => {
    if (!answer) return
    act.done(`${words.did.find}: ${answer.text}`)
    void device.copy(answer.text).then(() => {
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
    })
  }
  const knows = memoryWords(language)
  const { toldBy = [], looked = [], isUnknown, missing } = task
  if (isUnknown)
    return (
      <>
        <p lang="en" className="text-reading text-pretty text-ink-quiet">
          {plan.question}
        </p>
        <output className="mt-2 block text-card font-medium text-pretty">{missing ? (missing.why === 'off' ? waitingWords(language).apps[missing.app].off : null) : knows.unknown}</output>
        {missing && <AppOffer key={missing.app} missing={missing} language={language} onReady={act.askAgain} />}
        <Keys look={look} checked={checked} ways={ways}>
          {missing ? (
            <TextButton onClick={act.lookOnTheWeb}>{knows.web}</TextButton>
          ) : (
            <Button look="primary" onClick={act.lookOnTheWeb} className="px-5" {...runs('primary')}>
              {knows.web} <ActKey />
            </Button>
          )}
        </Keys>
      </>
    )
  return (
    <>
      <p lang="en" className="text-reading text-pretty text-ink-quiet">
        {plan.question}
      </p>
      <p lang="en" aria-live="polite" aria-busy={answering === 'waiting'} className={`mt-2 ${answer && answer.text.length > LONG_ANSWER ? 'text-reading' : 'text-card'} font-medium whitespace-pre-line text-pretty`}>
        {answer?.text}
      </p>
      {!answer && <Note>{answering === 'failed' ? <TextButton onClick={act.lookAgain}>{words.notFound}</TextButton> : <span className="animate-pulse motion-reduce:animate-none">{words.finding}</span>}</Note>}
      {toldBy.length > 0 && <Rests lines={toldBy} language={language} words={knows} />}
      {looked.length > 0 && <LookedIn apps={looked} language={language} />}
      {answer?.sources && toldBy.length === 0 && looked.length === 0 && (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-3 text-body text-ink-quiet">
          {answer.sources.length > 0 ? words.sources : task.isAboutFront ? frontWords(language).fromThere : words.notLookedUp}
          {answer.sources.map(({ title, url }) =>
            url ? (
              <a key={url} href={url} target="_blank" rel="noreferrer" lang="en" className="inline-flex min-h-8 items-center text-ink underline underline-offset-4 hover:text-accent">
                {new URL(url).host.replace(/^www\./, '')}
              </a>
            ) : (
              <span key={title}>{title}</span>
            ),
          )}
        </p>
      )}
      <Keys look={look} checked={checked} ways={ways}>
        {answer?.sources && (
          <>
            {act.askMore ? (
              <>
                <Button look="primary" onClick={act.askMore} className="px-5" {...runs('primary')}>
                  {words.askMore} <ActKey />
                </Button>
                <TextButton onClick={copy}>{isCopied ? words.copied : words.copy}</TextButton>
              </>
            ) : (
              <Button look="primary" onClick={copy} className="min-w-28">
                {isCopied ? words.copied : words.copy}
              </Button>
            )}
            <TextButton onClick={() => act.signIt(answer.text)}>{words.toMe}</TextButton>
          </>
        )}
      </Keys>
    </>
  )
}

/** "Remember that Dana doesn't eat meat." It's kept as it stands here, so it can be put right first. */
function RememberCard({ plan, language, words, act, look, checked, ways }: CardProps<'remember'>) {
  const [said, setSaid] = useState<string>()
  const { text, day, time } = plan
  const keep = () => {
    rememberAgain()
    void keepLines([asTheirs(plan)]).then(
      () => {
        setSaid(words.remembered)
        act.done(`${words.did.remember}: ${text}`)
      },
      () => setSaid(words.notRemembered),
    )
  }
  const isKept = said === words.remembered
  return (
    <>
      <div className="[&_p]:text-card">
        <Holes sentence={words.remember} fill={{}} />
      </div>
      <MarkedBox name={words.remember} value={text} isLocked={isKept} onChange={(next) => act.changePlan({ ...plan, text: next })} />
      {day && <Note>{`${dayShown(day, language)}${time ? `, ${timeShown(time, language)}` : ''}`}</Note>}
      <Keys look={look} checked={checked} ways={ways} said={said}>
        <Button look={look} onClick={keep} disabled={isKept || !text.trim()} className="px-5 sm:px-6" {...runs(look, isKept)}>
          {words.rememberIt} {look === 'primary' && <ActKey />}
        </Button>
      </Keys>
    </>
  )
}

function OpenCard({ plan, words, act, look, checked, ways }: CardProps<'open'>) {
  const [said, setSaid] = useState<string>()
  return (
    <>
      <Holes sentence={words.open} fill={{ name: <span className="text-ink">{plan.name}</span> }} />
      <p className="mt-2 text-reading text-ink-quiet [overflow-wrap:anywhere]">{new URL(plan.address).host}</p>
      <Keys look={look} checked={checked} ways={ways} said={said}>
        <a
          href={plan.address}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            setSaid(words.opened)
            act.done(`${words.did.open}: ${plan.name}`)
          }}
          className={`${buttonLook[look]} px-5 sm:px-6`}
          {...runs(look, said !== undefined)}
        >
          {words.goThere} {look === 'primary' && <ActKey />}
        </a>
      </Keys>
    </>
  )
}
