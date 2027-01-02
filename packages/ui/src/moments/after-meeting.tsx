// A meeting in another app is over. Its words stay until you've said what becomes of them, because without a yes they're gone. None of them stands here: others may still see this screen.
import { putsOf } from '@kakite/core/kept/puts'
import { agreedToSign, NOTHING_AGREED, PUT_THESE, toDoIn, YOU, type KeptTalk } from '@kakite/core/kept/talk'
import { dayOfPromise } from '@kakite/core/day/in-letter'
import { asFault } from '@kakite/core/faults'
import type { Talk } from '@kakite/core/talk/talk'
import { timeOf } from '@kakite/core/when'
import { Users } from 'lucide-react'
import { use, useState } from 'react'
import { begin } from '../engine/jobs.ts'
import type { After } from '../engine/kept/talks.ts'
import { Face } from '../parts/face.tsx'
import { useMe } from '../use/me.ts'
import { useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { SignsContext } from '../use/signer.ts'
import { useAfters } from '../use/talks.ts'
import { putsIntoCalendar } from './into-calendar.tsx'
import { Line } from './line.tsx'
import { Question } from './question.tsx'

/** What was said with somebody here is asked about on its own page. */
const isMeeting = ({ its }: After) => its.where === 'call',
  isToSee = (one: After) => isMeeting(one) && (one.is === 'asked' || one.is === 'kept')
export const useAfterMeeting = () => useAfters().find(isToSee)

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })
/** "Zoom, with Maya and Tola" */
function nameOfIt({ name, app, people }: KeptTalk) {
  const names = people.flatMap((one) => one.name ?? []),
    what = name ?? `Your meeting${app ? ` in ${app}` : ''}`
  return names.length ? `${what}, with ${list.format(names)}` : what
}

export function AfterMeeting({ open }: { open: (path: string) => void }) {
  const engine = useEngine(),
    one = useAfterMeeting(),
    /** Two in a row, and it has to say which one it means. */ isOneOfSome =
      useAfters().filter((its) => isMeeting(its) && its.is === 'asked').length > 1,
    { close: stopSigning } = use(SignsContext),
    [reading, setReading] = useState<Talk>(),
    [wrong, setWrong] = useState<{ of: Talk; says: string }>()
  if (!one) return null
  const { talk, is, id, its, unsafe } = one,
    seen = () => engine.talks.lookedAt(talk)
  if (is === 'kept')
    return unsafe ? (
      <Line
        key={`${id} not`}
        says={unsafe.says}
        acts={[{ says: 'Try again', does: () => void engine.talks.keepAgain(one) }]}
        stays="waits"
        gone={seen}
      />
    ) : (
      <Line
        key={id}
        says="It’s in your Library."
        acts={[
          {
            says: 'Open it',
            does: () => {
              seen()
              open(`/library/${id}`)
            },
          },
        ]}
        stays="long"
        gone={seen}
      />
    )
  const keeps = () => void engine.talks.keepIt(one),
    drops = () => {
      stopSigning()
      engine.talks.throwAway(one)
    }
  if (its.agreed) return <Agreed key={its.ended} its={its} keeps={keeps} drops={drops} />
  /** What came out of it, also when they won't keep a word. */
  const agree = async () => {
    setReading(talk)
    setWrong(undefined)
    try {
      const found = await engine.talks.whatWeAgreed(its)
      void engine.talks.putAfter(talk, (now) => ({ ...now, agreed: found }))
    } catch (error) {
      setWrong({ of: talk, says: asFault(error).says })
    }
    setReading(undefined)
  }
  const isReading = reading === talk
  return (
    <Question
      key={its.ended}
      why={
        wrong?.of === talk
          ? wrong.says
          : isReading
            ? 'Reading what was said'
            : `${isOneOfSome ? `${timeOf(its.ended)}. ` : ''}${nameOfIt(its)}`
      }
      says="Keep the words?"
      isTall
      // Escape doesn't say what becomes of them.
      gone={() => {}}
      answers={[
        { says: 'Keep', does: keeps, isMain: true },
        { says: 'What did we agree?', does: () => void (isReading || agree()) },
        { says: 'No', does: drops },
      ]}
    />
  )
}

/** Who does it: you, one of them, or all of you together. */
function Whose({ who, its }: { who: number | undefined; its: KeptTalk }) {
  const me = useMe().data?.person?.name,
    name = who === YOU ? me : its.people.find(({ id }) => id === who)?.name
  if (name) return <Face name={name} />
  return (
    <span className="face" data-unknown="" aria-hidden>
      {who === undefined ? <Users size={19} /> : '?'}
    </span>
  )
}
/** Each thing with the one place it can go: a day in your calendar, or your list. It only goes there by your press. */
function Agreed({ its, keeps, drops }: { its: KeptTalk; keeps: () => void; drops: () => void }) {
  const engine = useEngine(),
    note = useNote(),
    { signTo } = use(SignsContext),
    [done, setDone] = useState<readonly string[]>([]),
    all = its.agreed ? [...its.agreed.promised, ...its.agreed.agreed] : [],
    mine = new Set(toDoIn(its)),
    /** Whatever names a day goes into the calendar. */ [days] = useState(() => {
      const here = { now: Date.now(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone }
      return new Map(all.map(({ words }) => [words, dayOfPromise(words, its.ended, here)]))
    })
  const goes = (words: string) => {
    setDone((before) => [...before, words])
    const when = days.get(words)
    if (when) return void putsIntoCalendar(engine, putsOf(words, when))
    begin(engine, PUT_THESE, { selected: `- ${words}` }).catch((error: unknown) => {
      setDone((before) => before.filter((one) => one !== words))
      note({ words: asFault(error).says })
    })
  }
  return (
    <div className="what-agreed" role="status">
      <h2>{all.length ? 'What you agreed' : NOTHING_AGREED}</h2>
      {all.length > 0 && (
        <ul>
          {all.map((one) => {
            const who: number | undefined = its.agreed?.promised.find((other) => other === one)?.who,
              isIn = done.includes(one.words),
              hasDay = Boolean(days.get(one.words))
            return (
              <li key={one.words}>
                <Whose who={who} its={its} />
                <p dir="auto">
                  {one.words}
                  {one.unsure && <small>I’m not sure of this one</small>}
                </p>
                {mine.has(one.words) && !one.unsure && (
                  <button type="button" disabled={isIn} onClick={() => goes(one.words)}>
                    {hasDay ? (isIn ? 'On your calendar' : 'On my calendar') : isIn ? 'On your list' : 'On my list'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <div>
        <button type="button" data-main="" onClick={keeps}>
          Keep the words
        </button>
        <button type="button" onClick={drops}>
          Don’t keep
        </button>
        {all.length > 0 && (
          <button type="button" onClick={() => void signTo(agreedToSign(its), { isPressed: true, whole: true })}>
            Sign it to me
          </button>
        )}
      </div>
    </div>
  )
}
