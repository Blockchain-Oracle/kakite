// What's left of a talk, and whether Kakite asks before it signs a sound. Both are the same on every computer of theirs. Where it stays out, and its microphone, belong to this computer only.
import type { CallWays, PutIn } from '@kakite/core/device/device'
import { asFault } from '@kakite/core/faults'
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../engine/device.ts'
import { useNote } from '../use/note.ts'
import { Button } from '../parts/button.tsx'
import { Loading } from '../parts/empty.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting } from '../parts/switch.tsx'
import { HomeSounds } from './home-sounds.tsx'
import { One } from './may-see.tsx'
import { useEngine } from '../use/provider.tsx'
import { useWays } from '../use/me.ts'

export function SoundsPart() {
  const { calls, plays } = device()
  return (
    <>
      <Words />
      {(calls || plays) && <SoundHere />}
      {calls && <Calls calls={calls} />}
      {plays && <Plays plays={plays} />}
      <HomeSounds />
    </>
  )
}

const SIGNS = [
  ['ask', 'I ask each time'],
  ['always', 'I always sign it'],
] as const
/** What the computer plays. What its microphone hears is something else, and has another word. */
function SoundHere() {
  const engine = useEngine(),
    note = useNote(),
    { sounds } = useWays()
  return (
    <Setting
      name="Sound on this Mac"
      why={
        sounds === 'always'
          ? 'Nothing asks, on any of your computers. You close it when you don’t need it'
          : 'A video, a voice message, a meeting: “Shall I sign it?”'
      }
    >
      <Choice
        name="Sound on this Mac"
        of={SIGNS}
        now={sounds}
        change={(to) => void engine.me.setWays({ sounds: to }).catch((error) => note({ words: asFault(error).says }))}
      />
    </Setting>
  )
}

const KEEPS = [
  ['ask', 'Ask me'],
  ['always', 'Always'],
  ['never', 'Never'],
] as const
function Words() {
  const engine = useEngine(),
    note = useNote(),
    { keeps } = useWays()
  return (
    <Setting
      name="Keep the words of a talk"
      why={
        {
          ask: 'I ask when it’s over',
          always: 'In a meeting by link they read that before they join',
          never: 'They’re gone when it’s over. You can still keep one',
        }[keeps]
      }
    >
      <Choice
        name="Keep the words of a talk"
        of={KEEPS}
        now={keeps}
        change={(to) => void engine.me.setWays({ keeps: to }).catch((error) => note({ words: asFault(error).says }))}
      />
    </Setting>
  )
}

/** It's read again when they come back to this window: "Never in Zoom" is pressed somewhere else. */
function useRead<It>(read: () => Promise<It>) {
  const [now, setNow] = useState<It>(),
    looks = useEffectEvent(() => void read().then(setNow))
  useEffect(() => {
    looks()
    const look = () => looks()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [])
  return [now, setNow] as const
}

/** Where they've said never. */
function StaysOut({
  title,
  away,
  again,
  set,
}: {
  title: string
  away: CallWays['away']
  /** "I sign calls in Zoom again" */ again: (name: string) => string
  set: (away: CallWays['away']) => void
}) {
  const note = useNote()
  if (!away.length) return null
  return (
    <>
      <h2 className="part">{title}</h2>
      <ul className="list">
        {away.map(({ id, name }) => (
          <One
            key={id}
            id={id}
            name={name}
            press={() => {
              set(away.filter((one) => one.id !== id))
              note({ words: again(name), undo: () => set(away) })
            }}
            says={again(name)}
          />
        ))}
      </ul>
    </>
  )
}

/** A video, a lesson, a voice message. */
function Plays({ plays }: { plays: NonNullable<ReturnType<typeof device>['plays']> }) {
  const [now, setNow] = useRead(plays.ways)
  if (!now) return <Loading />
  if (now.isTooOld)
    return (
      <Setting
        name="What plays in other apps"
        why="A video, a lesson, a voice message. This Mac can’t let me hear them yet: it needs macOS 26 or newer"
      />
    )
  return (
    <StaysOut
      title="I don’t ask about what plays in these"
      away={now.away}
      again={(name) => `I ask about what plays in ${name} again`}
      set={(away) => void plays.setWays({ away }).then(setNow)}
    />
  )
}

function Calls({ calls }: { calls: NonNullable<ReturnType<typeof device>['calls']> }) {
  const note = useNote(),
    [now, setNow] = useRead(calls.ways),
    [microphone, setMicrophone] = useRead(calls.microphone),
    [isBusy, setIsBusy] = useState(false)
  if (!now) return <Loading />
  const does = async (what: () => Promise<PutIn>, done: string) => {
    setIsBusy(true)
    const is = await what().catch((): PutIn => 'wrong')
    setIsBusy(false)
    setMicrophone(await calls.microphone())
    if (is !== 'cancelled')
      note({
        words:
          is === 'done' ? done : is === 'inCall' ? 'You’re in a meeting. Take it out after that' : 'That didn’t work',
      })
  }
  const isIn = microphone && microphone.is !== 'out'
  return (
    <>
      {microphone && (
        <Setting
          name="My microphone"
          why={
            microphone.is === 'old'
              ? 'There’s a newer one. The Mac asks for your password'
              : isIn
                ? 'It’s in this Mac, so a meeting can hear me. It says nothing outside of one'
                : 'A meeting hears me through it. The Mac asks for your password once, and its sound stops for a moment'
          }
        >
          {microphone.is === 'old' && (
            <Button disabled={isBusy} onClick={() => void does(calls.putIn, 'The new one is in')}>
              Put it in
            </Button>
          )}
          {isIn ? (
            <Button look="plain" disabled={isBusy} onClick={() => void does(calls.takeOut, 'It’s out of this Mac')}>
              Take it out
            </Button>
          ) : (
            <Button disabled={isBusy} onClick={() => void does(calls.putIn, 'It’s in')}>
              Put it in
            </Button>
          )}
        </Setting>
      )}
      <StaysOut
        title="I don’t ask about meetings in these"
        away={now.away}
        again={(name) => `I ask about meetings in ${name} again`}
        set={(away) => void calls.setWays({ away }).then(setNow)}
      />
    </>
  )
}
