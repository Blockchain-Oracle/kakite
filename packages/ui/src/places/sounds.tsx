// What's left of a talk, everywhere. And calls in other apps: whether Kakite signs them by itself, whether it speaks for you there, and where it stays out. That's kept on this computer only.
import type { CallWays, OurMicrophone, PlayWays, PutIn } from '@kakite/core/device'
import { asFault } from '@kakite/core/faults'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { setWays, useWays } from '../data/me.ts'
import { device } from '../data/this-device.ts'
import { useNote } from '../frame/note.tsx'
import { Button } from '../parts/button.tsx'
import { Loading } from '../parts/empty.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { HomeSounds } from './home-sounds.tsx'
import { One } from './may-see.tsx'

const SPEAKS = [
  ['always', 'Always'],
  ['ask', 'Ask me'],
  ['never', 'Never'],
] as const
export function SoundsPart() {
  const { calls, plays } = device()
  return (
    <>
      <Words />
      {calls && <Calls calls={calls} />}
      {plays && <PlaysPart plays={plays} />}
      <HomeSounds />
    </>
  )
}

const KEEPS = [
  ['ask', 'Ask me'],
  ['always', 'Always'],
  ['never', 'Never'],
] as const
function Words() {
  const client = useQueryClient(),
    note = useNote(),
    { keeps } = useWays()
  return (
    <Setting
      name="Keep the words of a talk"
      why={
        {
          ask: 'I ask when it’s over',
          always: 'My hello tells them, or they read it before they join',
          never: 'They’re gone when it’s over. You can still keep one',
        }[keeps]
      }
    >
      <Choice
        name="Keep the words of a talk"
        of={KEEPS}
        now={keeps}
        change={(to) => void setWays(client, { keeps: to }).catch((error) => note({ words: asFault(error).says }))}
      />
    </Setting>
  )
}

/** A video, a lesson, a voice message. */
function PlaysPart({ plays }: { plays: NonNullable<ReturnType<typeof device>['plays']> }) {
  const note = useNote(),
    [now, setNow] = useState<PlayWays>()
  useEffect(() => {
    const look = () => void plays.ways().then(setNow)
    look()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [plays])
  if (!now) return <Loading />
  if (now.isTooOld)
    return (
      <Setting
        name="Sign what plays"
        why="A video, a lesson, a voice message, in any app. This Mac can’t do it yet: it needs macOS 26 or newer"
      />
    )
  const set = (change: Partial<PlayWays>) => void plays.setWays(change).then(setNow)
  return (
    <>
      <SwitchSetting
        name="Offer to sign what plays"
        why="When something plays, I ask first. I only listen to the app you choose, and I keep no recording."
        on={now.signs !== false}
        change={(signs) => set({ signs })}
      />
      {now.signs && (
        <SwitchSetting
          name="Only the words"
          why="I write them down, and nobody signs them"
          on={Boolean(now.readsOnly)}
          change={(is) => set({ readsOnly: is || undefined })}
        />
      )}
      {now.signs !== false && now.away.length > 0 && (
        <>
          <h2 className="part">I stay away from what plays in these</h2>
          <ul className="list">
            {now.away.map(({ id, name }) => (
              <One
                key={id}
                id={id}
                name={name}
                press={() => {
                  set({ away: now.away.filter((one) => one.id !== id) })
                  note({ words: `I sign what plays in ${name} again`, undo: () => set({ away: now.away }) })
                }}
                says={`Sign what plays in ${name} again`}
              />
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function Calls({ calls }: { calls: NonNullable<ReturnType<typeof device>['calls']> }) {
  const note = useNote(),
    [now, setNow] = useState<CallWays>(),
    [microphone, setMicrophone] = useState<OurMicrophone>(),
    [isBusy, setIsBusy] = useState(false)
  useEffect(() => {
    const look = () => {
      void calls.ways().then(setNow)
      void calls.microphone().then(setMicrophone)
    }
    look()
    addEventListener('focus', look)
    return () => removeEventListener('focus', look)
  }, [calls])
  if (!now) return <Loading />
  const set = (change: Partial<CallWays>) => void calls.setWays(change).then(setNow)
  const does = async (what: () => Promise<PutIn>, done: string) => {
    setIsBusy(true)
    const is = await what().catch((): PutIn => 'wrong')
    setIsBusy(false)
    setMicrophone(await calls.microphone())
    if (is !== 'cancelled')
      note({
        words: is === 'done' ? done : is === 'inCall' ? 'You’re in a call. Take it out after that' : 'That didn’t work',
      })
  }
  const isIn = microphone && microphone.is !== 'out'
  return (
    <>
      <SwitchSetting
        name="Offer to sign my calls"
        why="I ask at the start of each call. If you say yes, I hear it on this Mac and send the words to Sign-Speak."
        on={now.signs !== false}
        change={(signs) => set({ signs })}
      />
      {now.signs !== false && (
        <>
          <Setting name="Speak for me in calls" why="You sign, and they hear a voice">
            <Choice
              name="Speak for me in calls"
              of={SPEAKS}
              now={now.speaks ?? 'ask'}
              change={(to) => set({ speaks: to === 'ask' ? undefined : to })}
            />
          </Setting>
          {microphone && (
            <Setting
              name="My microphone"
              why={
                microphone.is === 'old'
                  ? 'There’s a newer one. The Mac asks for your password'
                  : isIn
                    ? 'It’s in this Mac, so a call can hear me. It says nothing outside of calls'
                    : 'A call hears me through it. The Mac asks for your password once, and its sound stops for a moment'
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
          {now.away.length > 0 && (
            <>
              <h2 className="part">I stay out of calls in these</h2>
              <ul className="list">
                {now.away.map(({ id, name }) => (
                  <One
                    key={id}
                    id={id}
                    name={name}
                    press={() => {
                      set({ away: now.away.filter((one) => one.id !== id) })
                      note({ words: `I sign calls in ${name} again`, undo: () => set({ away: now.away }) })
                    }}
                    says={`Sign calls in ${name} again`}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  )
}
