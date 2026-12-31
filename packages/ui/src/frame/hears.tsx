// "Maybe a knock?" A sound they wanted to know about was heard, so the whole screen says so, on every page, until they press.
import { addressOf } from '@kakite/core/places'
import { FAULTS } from '@kakite/core/faults'
import { ENGLISH } from '@kakite/core/languages'
import { useAudience } from '../data/audience.ts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  again,
  answered,
  listens,
  mayAsk,
  missedSeen,
  TALKING,
  THEIR_NAME,
  useHeard,
  useHomeNow,
  useHomeSounds,
  useMissed,
  type Heard,
} from '../data/home-sounds.ts'
import { waysNow } from '../data/me.ts'
import { device } from '../data/this-device.ts'
import { Button } from '../parts/button.tsx'
import { timeOf } from '../parts/when.ts'
import { buzz } from './needs-you.tsx'
import { useNote } from './note.tsx'
import { useWhere } from '../parts/which-window.tsx'

const LIST = {
  knock: 'a knock',
  bell: 'your doorbell',
  baby: 'your baby',
  [THEIR_NAME]: 'your name',
  [TALKING]: 'somebody talking',
} as const
const nameOf = ({ sound, usual, name }: Heard) =>
  sound === THEIR_NAME || sound === TALKING
    ? LIST[sound]
    : usual
      ? LIST[usual]
      : name.replace(/^(?:The|My|Our|A|An)\b/, (first) => first.toLowerCase())
/** It's never sure, and says so. */
export const maybe = (one: Heard) => (one.sound === TALKING ? 'Is somebody talking to you?' : `Maybe ${nameOf(one)}?`)
/** Each its own, so a hand on the phone knows which one it is. */
const BUZZES = {
    knock: [90, 90, 90, 90, 90],
    bell: [500, 160, 500],
    baby: [160, 100, 160, 100, 420],
    own: [300, 120, 90],
    name: [90, 80, 300],
    talking: [200, 120, 200],
  } as const,
  BUZZES_MS = 2_600
/** It's lit up for so long, and then it only stays there. */
const LIT_MS = 60_000
const timeAt = (ms: number) => timeOf(new Date(ms).toISOString())

/** `shows`: on the Mac the window has to grow for it. Another window of the same app listens and shows it, so this one only says when it can't. */
export function Hears({
  shows,
  isSeen = false,
  isLoud = false,
}: {
  shows?: (is: boolean) => void
  /** Others may be looking at this screen, so what somebody said in the room isn't on it. */ isSeen?: boolean
  /** This computer talks itself: a call, or something plays. */ isLoud?: boolean
}) {
  const client = useQueryClient(),
    { isAny } = useHomeSounds(),
    all = useHeard(),
    missed = useMissed(),
    tell = useNote(),
    isHere = device().home?.isHere ?? true
  const language = useEffectEvent(() => waysNow(client).languages[0] ?? ENGLISH),
    loud = useEffectEvent(() => isLoud)
  useEffect(
    () =>
      isAny && isHere
        ? listens(
            () => language(),
            () => loud(),
          )
        : undefined,
    [isAny, isHere],
  )
  const says = useEffectEvent((from: number, to: number) => {
    tell({ words: `I heard nothing from ${timeAt(from)} to ${timeAt(to)}. This page was behind something` })
    missedSeen()
  })
  useEffect(() => {
    if (missed) says(missed.from, missed.to)
  }, [missed])
  const [first] = all,
    is = Boolean(first && isHere)
  useEffect(() => shows?.(is), [shows, is])
  if (first && isHere)
    return <Maybe key={`${first.id} ${first.times}`} one={first} more={all.slice(1)} isSeen={isSeen} />
  // On the Mac it hangs over other apps, so what's wrong is said in Kakite's own window.
  return isAny && !shows ? <CantHear /> : null
}

function Maybe({ one, more, isSeen }: { one: Heard; more: readonly Heard[]; isSeen: boolean }) {
  const { quiet } = useAudience()
  const { go } = useWhere(),
    tell = useNote(),
    press = useRef<HTMLButtonElement>(null),
    [isLit, setIsLit] = useState(true),
    says = quiet ? 'Sound at home' : maybe(one),
    kind = one.sound === THEIR_NAME ? 'name' : one.sound === TALKING ? 'talking' : (one.usual ?? 'own'),
    isAtDoor = kind === 'knock' || kind === 'bell',
    isToTalk = isAtDoor || kind === 'talking',
    { usual } = useHomeSounds(),
    isTaught = !isAtDoor || Boolean(usual.find(({ id }) => id === kind)?.prints.length)
  useEffect(() => press.current?.focus(), [])
  useEffect(() => {
    const now = () => buzz([...BUZZES[kind]]),
      beat = setInterval(now, BUZZES_MS),
      calm = setTimeout(() => {
        clearInterval(beat)
        setIsLit(false)
      }, LIT_MS)
    now()
    return () => {
      clearInterval(beat)
      clearTimeout(calm)
      buzz([0])
    }
  }, [kind])
  useEffect(() => {
    if (
      device().app !== 'web' ||
      (!document.hidden && document.hasFocus()) ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    )
      return
    // On an Android phone a page may not do this by itself, and there the phone buzzes.
    try {
      const note = new Notification(says, {
        tag: 'kakite-sound',
        requireInteraction: true,
        body: one.words ?? `At ${timeAt(one.at)}`,
      })
      note.addEventListener('click', () => {
        focus()
        note.close()
      })
      return () => note.close()
    } catch {
      return undefined
    }
  }, [says, one.at, one.words])
  const known = () => answered(one, true)
  return (
    <div
      className="rings heard"
      data-compact={quiet ? '' : undefined}
      role="alertdialog"
      aria-modal="true"
      aria-label={says}
      data-calm={isLit ? undefined : ''}
    >
      <h1>{says}</h1>
      {!quiet && (
        <p>
          {one.words && !isSeen && <q dir="auto">{one.words}</q>}
          <span>
            {one.times > 1 ? `${one.times} times, from ${timeAt(one.at)} to ${timeAt(one.last)}` : timeAt(one.at)}
          </span>
          {more.length > 0 && <span>And before that: {more.map(nameOf).join(', ')}</span>}
        </p>
      )}
      <div className="gap">
        {isToTalk && (
          <button
            type="button"
            ref={press}
            className="btn"
            onClick={() => {
              known()
              go(addressOf('in-person'))
            }}
          >
            Talk to them
          </button>
        )}
        <button
          type="button"
          ref={isToTalk ? undefined : press}
          className={isToTalk ? 'btn plain' : 'btn'}
          onClick={known}
        >
          Thank you
        </button>
        <button
          type="button"
          className="btn plain"
          onClick={() => {
            answered(one, false)
            tell(
              isTaught
                ? { words: kind === 'name' || kind === 'talking' ? 'Sorry' : 'Sorry. I’ll listen better' }
                : {
                    words: `Sorry. If you teach me ${kind === 'knock' ? 'your door' : 'your bell'}, I hear it better`,
                    act: { says: 'Teach me', does: () => go('/you/sounds') },
                  },
            )
          }}
        >
          It wasn’t
        </button>
      </div>
    </div>
  )
}

/** It should be listening and it isn't. Nobody may believe that it does. */
function CantHear() {
  const now = useHomeNow(),
    { place, inside } = useWhere()
  // On its own page it's said there, and while they talk the talk has the microphone.
  if (
    (now.is !== 'battery' && now.is !== 'wrong' && now.is !== 'asleep') ||
    (place === 'you' && inside[0] === 'sounds')
  )
    return null
  return (
    <div className="door-over">
      <div className="at-door words-wait" role="status">
        <WhyNot />
      </div>
    </div>
  )
}
export function WhyNot() {
  const { is, why } = useHomeNow(),
    [seesSwitch, setSeesSwitch] = useState(false),
    isOff = why?.code === 'mic-off'
  if (is === 'battery')
    return (
      <>
        <span>
          <b>I can’t hear your sounds now</b>
          <small>Your battery is at 10%, so I stopped</small>
        </span>
        <div className="gap">
          <Button look="plain" onClick={() => again(true)}>
            Listen anyway
          </Button>
        </div>
      </>
    )
  if (is === 'asleep')
    return (
      <span>
        <b>I can’t hear your sounds yet</b>
        <small>Press anywhere on this page, and I listen</small>
      </span>
    )
  if (is !== 'wrong') return null
  return (
    <>
      <span>
        <b>I can’t hear your sounds now</b>
        <small>
          {isOff && seesSwitch
            ? 'Press the sign beside the address, at the top, and switch the microphone on'
            : isOff
              ? 'The microphone is off for me'
              : (why?.says ?? FAULTS['cant-listen'].says)}
        </small>
      </span>
      <div className="gap">
        {isOff && !seesSwitch && device().app === 'web' && (
          <Button look="plain" onClick={() => setSeesSwitch(true)}>
            Show me the switch
          </Button>
        )}
        <Button onClick={() => void mayAsk()}>{why?.code === 'mic-ask' ? 'Let me hear' : 'Try again'}</Button>
      </div>
    </>
  )
}
