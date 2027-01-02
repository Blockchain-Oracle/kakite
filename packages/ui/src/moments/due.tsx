// It's time. One card says what it is: a timer, an alarm, a reminder. You can't hear a timer or an alarm, so behind their card the whole screen gets light.
// Rules 53 to 56. When the light comes is in core/kept/due.ts.
import { againIn, ASIDE_MS, asOver, dueAt, lengthOf, lightsAfter, LIGHT } from '@kakite/core/kept/due'
import { asChange } from '@kakite/core/kept/kept'
import { routineOf } from '@kakite/core/kept/routine'
import { asWritten, type Body } from '@kakite/core/kept/thing'
import { dueId } from '@kakite/core/now/wants'
import { namedIn } from '@kakite/core/sentence/known-as'
import { timeOf } from '@kakite/core/when'
import { Bell } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { keepsBuzzing } from '../engine/buzz.ts'
import { device } from '../engine/device.ts'
import { PersonMark } from '../parts/app-mark.tsx'
import { ClockFace } from '../parts/clock-face.tsx'
import { SECONDS_MS, useClock } from '../use/clock.ts'
import { useIsSeen } from '../use/is-seen.ts'
import { useIsUp, useKeepsDue, type One, type Timed } from '../use/due.ts'
import { useNote } from '../use/note.ts'
import { useFacts } from '../use/now.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useTalkHere } from '../use/room.ts'
import { useKind } from '../use/things.ts'
import { Question, type Answer } from './question.tsx'

const MINUTE_MS = 60_000,
  BUZZES_MS = 2_000,
  /** They may be in the middle of a word when the light comes. */ EARLY_MS = 1_000
const AGAIN = { timer: 5, alarm: 10, reminder: 10 }
/** More letters than these, and they're smaller, so it's still one word on the wall. */
const LONG = 6

const longOf = ({ body }: Timed) => (body as Body<'timer'>).long
/** What it's called. A timer without a name is called by how long it was. */
export const nameOf = (one: Pick<One, 'words' | 'kind'> & One) =>
  one.words
    ? asWritten(one.words)
    : one.kind === 'timer'
      ? lengthOf(longOf(one))
      : one.kind === 'alarm'
        ? 'Alarm'
        : 'Reminder'
export const clockOfDue = (one: One) => {
  const at = new Date(dueAt(one) ?? 0)
  return timeOf(at.toISOString())
}

/** "08:30", for the two hands. */
const handsOf = (at: string) => {
  const [hours, minutes] = at.split(':').map(Number)
  return { hours: hours! % 12, minutes: minutes! }
}
/** Its picture: a clock that shows its own time, or the person it's about. */
export function DuePicture({ one }: { one: Timed }) {
  const { things: people } = useKind('person'),
    who = one.kind === 'reminder' ? namedIn(one.words, people) : undefined
  if (who) return <PersonMark name={who.words} />
  if (one.kind === 'reminder') return <Bell size={23} aria-hidden />
  if (one.kind === 'routine') return <ClockFace {...handsOf(routineOf(one).every.at)} />
  if (one.kind === 'timer') return <ClockFace hours={12} minutes={Math.round(longOf(one) / MINUTE_MS) % 60} />
  const at = new Date(dueAt(one) ?? 0)
  return <ClockFace hours={at.getHours() % 12} minutes={at.getMinutes()} />
}

/** On a page it hangs at the top by itself, over whatever stands there. */
export function TimeIsUpHere() {
  const its = useIsUp(),
    isInTalk = Boolean(useTalkHere())
  // In a talk it stands in the black that hangs there already.
  return its && !isInTalk ? (
    <aside className="shape time-is-up" aria-label="Kakite">
      <TimeIsUp />
    </aside>
  ) : null
}
export function TimeIsUp() {
  const its = useIsUp()
  return its ? <Up key={`${its.one.id} ${dueAt(its.one)}`} {...its} /> : null
}

function Up({ one, isOpened }: { one: One; isOpened: boolean }) {
  const { first, due } = useEngine(),
    keep = useKeepsDue(),
    tell = useNote(),
    facts = useFacts(),
    isSeen = useIsSeen(),
    { kind } = one,
    [id] = useState(() => dueId({ id: one.id, at: dueAt(one)! })),
    /** It rang, and nobody came. */ isLate = isOpened && kind !== 'reminder',
    lights = isLate ? undefined : lightsAfter(kind, facts),
    // What decides is how it was when it rang: a hand on the mouse a minute later doesn't make it wait again.
    [waits] = useState(lights),
    [isLit, light] = useState(false)
  const name = isSeen ? '' : nameOf(one),
    at = clockOfDue(one)
  const closes = () => {
      due.shut()
      first.done(id)
    },
    saves = (change: ReturnType<typeof asChange>) => {
      closes()
      keep(change)
    },
    over = () => saves(asOver(asChange(one))),
    later = () => saves(againIn(asChange(one), AGAIN[kind] * MINUTE_MS)),
    back = () => keep({ ...asChange(one), madeAt: new Date().toISOString() })
  const again = () => timeOf(new Date(Date.now() + AGAIN[kind] * MINUTE_MS).toISOString())

  usePasses(isLit || lights === undefined ? undefined : waits, () => light(true))
  // They did something else meanwhile. What nobody was there for stays.
  usePasses(kind === 'reminder' && facts.there === true ? ASIDE_MS : undefined, closes)
  // A phone can lie face down.
  useEffect(() => (isLate ? undefined : keepsBuzzing(BUZZES_MS)), [isLate])

  const answers: Answer[] = isLate
    ? [{ says: 'OK', does: over, isMain: true }]
    : kind === 'reminder'
      ? [
          {
            says: 'Done',
            isMain: true,
            does: () => {
              over()
              tell({ words: 'Done.', undo: back })
            },
          },
          {
            says: 'In 10 minutes',
            does: () => {
              later()
              tell({ words: `${name || 'Your reminder'}, again at ${again()}.`, undo: back })
            },
          },
        ]
      : [
          { says: 'Stop', does: over, isMain: true },
          kind === 'timer'
            ? { says: '5 more minutes', does: later }
            : {
                says: 'In 10 minutes',
                does: () => {
                  later()
                  tell({ words: `Again at ${again()}.`, undo: back })
                },
              },
        ]
  const why = {
    timer: isLate ? `Your timer was done at ${at}` : 'Your timer is done',
    alarm: isLate ? `Your alarm was at ${at}` : `Your alarm, ${at}`,
    reminder: `Your reminder, ${at}`,
  }[kind]
  const isNear = waits === LIGHT.near && lights !== undefined
  return (
    <>
      <Question
        icon={<DuePicture one={one} />}
        why={name && (kind !== 'alarm' || one.words) ? why : undefined}
        says={name && (kind !== 'alarm' || one.words) ? name : why}
        answers={answers}
        size={isLate ? undefined : isLit ? 'lit' : 'due'}
        takesKeys={isLit && !isNear}
        {...(isNear && !isLit && { leftMs: waits })}
        gone={kind === 'reminder' ? closes : over}
      />
      {isLit && lights !== undefined && <Light one={one} stop={over} />}
    </>
  )
}

/** The room gets light, and it says what it's about so large that it can be read from the kitchen. Anything they press stops it. */
function Light({ one, stop }: { one: One; stop: () => void }) {
  const now = useClock(SECONDS_MS),
    [since] = useState(() => Date.now()),
    late = Math.floor((now - dueAt(one)!) / MINUTE_MS),
    name = nameOf(one),
    big = one.kind === 'alarm' ? clockOfDue(one) : name,
    under =
      one.kind === 'alarm'
        ? one.words && name
        : late > 0
          ? `It was done ${late === 1 ? 'a minute' : `${late} minutes`} ago`
          : one.words
            ? `Your ${lengthOf(longOf(one))} ${longOf(one) === MINUTE_MS ? 'is' : 'are'} over`
            : 'It’s over'
  useEffect(() => {
    device().over?.lights?.(true)
    return () => device().over?.lights?.(false)
  }, [])
  const pressed = useEffectEvent((press: KeyboardEvent) => {
    if (press.metaKey || press.ctrlKey || press.altKey || press.key === 'Tab') return
    // Somebody who goes through the buttons with the keys presses the one they're on.
    const isOnButton = document.activeElement?.closest('.arrival button') && ['Enter', ' '].includes(press.key)
    if (isOnButton) return
    press.preventDefault()
    if (Date.now() - since > EARLY_MS) stop()
  })
  useEffect(() => {
    const hears = (press: KeyboardEvent) => pressed(press)
    document.addEventListener('keydown', hears, { capture: true })
    return () => document.removeEventListener('keydown', hears, { capture: true })
  }, [])
  return createPortal(
    <Lamp press={stop}>
      <b data-long={big.length > LONG ? '' : undefined}>{big}</b>
      {under && <p>{under}</p>}
    </Lamp>,
    document.body,
  )
}
const Lamp = ({ press, children }: { press: () => void; children: ReactNode }) => (
  // The card in front of it says the same, and has the buttons.
  <div className="lamp" aria-hidden onPointerDown={press}>
    {children}
  </div>
)
