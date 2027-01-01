import type { KeyNow, NamedKey } from '@kakite/core/device/device'
import { useEffect, useEffectEvent, useState } from 'react'
import { useAudience } from '../look/audience.ts'
import { useCamera } from '../use/camera.ts'
import { useEngine } from '../use/provider.tsx'
import { affirmative, Capture } from './capture.tsx'
import { Keyboard, ShortcutHeard, WritingExample } from './keyboard.tsx'
import { device } from '../engine/device.ts'
import { prompts, type Representative } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import type { Step } from './journey.ts'

type Setup = {
  step: 'keys' | 'may' | 'thanks' | 'here'
  back: () => void
  finish: () => void
  next: (step: Step) => void
  replace: (step: Step) => void
  signing: boolean
  words: string
  represents: Representative | undefined
}

export function MacSetup({ step, back, finish, next, replace, words, represents, signing }: Setup) {
  const { key, types, hearSign } = device()
  const [current, setCurrent] = useState<KeyNow>()
  const [choices, offer] = useState<NamedKey[]>([])
  const [message, tell] = useState('')
  const [pending, wait] = useState(false)
  const [tried, triedKey] = useState(false)
  const [listening, listen] = useState(false)
  const pressed = useEffectEvent(() => {
    if (step === 'keys') triedKey(true)
  })
  const granted = useEffectEvent((on: boolean) => {
    if (step === 'may' && on) replace('thanks')
  })
  useEffect(() => {
    if (step !== 'keys' || !key) return
    void key.now().then(setCurrent)
    const off = key.hear(setCurrent)
    const stop = hearSign?.(() => pressed())
    return () => {
      off()
      stop?.()
    }
  }, [step, key, hearSign])
  useEffect(() => {
    if (step !== 'may' || !types) return
    let active = true
    void types.now().then((on) => {
      if (active) granted(on)
    })
    const unsubscribe = types.hear((on) => granted(on))
    return () => {
      active = false
      unsubscribe()
    }
  }, [step, types])
  async function pick(choice?: NamedKey) {
    if (!key) return
    try {
      if (choice) await key.set({ code: choice.code, with: choice.with })
      else await key.keep()
      setCurrent(await key.now())
      offer([])
      tell('')
    } catch {
      tell('Those keys aren’t available. Try another pair.')
    }
  }
  async function permit(yes: boolean) {
    if (!types) return
    wait(true)
    try {
      await types.set(yes)
      if (!yes) replace('here')
      else if (await types.now()) replace('thanks')
      else tell('Switch on Kakite in System Settings.')
    } catch {
      tell('I couldn’t open the switch. You can still copy.')
    } finally {
      wait(false)
    }
  }
  if (step === 'keys' && tried)
    return (
      <Stage page words="That opens me in every app." back={() => triedKey(false)}>
        <ShortcutHeard
          names={current?.says ?? []}
          next={() => {
            triedKey(false)
            next('may')
          }}
        />
        <Actions>
          <button
            className="fm-quiet"
            onClick={() => {
              triedKey(false)
              next('may')
            }}
          >
            Skip
          </button>
        </Actions>
      </Stage>
    )
  if (step === 'keys')
    return (
      <Stage page back={back} words={current?.also ? prompts.taken : prompts.keys} represents={represents}>
        {current && <Keyboard names={current.says} down={false} />}
        {current?.also && <p>{current.also} also opens with these keys.</p>}
        {message && <p role="status">{message}</p>}
        <Actions>
          {choices.map((option) => (
            <button className="fm-or" key={option.says.join()} onClick={() => void pick(option)}>
              {option.says.join(' + ')}
            </button>
          ))}
          {!choices.length && (
            <button className="fm-quiet" onClick={() => void key?.free().then(offer)}>
              Other keys
            </button>
          )}
          {current?.also && (
            <button className="fm-or" onClick={() => void pick()}>
              Keep these keys
            </button>
          )}
          <button className="fm-quiet" onClick={() => next('may')}>
            Skip
          </button>
        </Actions>
      </Stage>
    )
  if (step === 'may' && listening)
    return (
      <Capture
        confirmYes
        prompt={prompts.may}
        back={() => listen(false)}
        type={() => {
          listen(false)
          tell('Choose one of these.')
        }}
        result={(answer) => {
          listen(false)
          if (affirmative(answer)) void permit(true)
          else if (/^no(?:,? thanks)?[.!]?$/i.test(answer.trim())) void permit(false)
          else tell('I didn’t catch that. Choose one of these.')
        }}
      >
        <WritingExample words={words || 'Hello.'} />
      </Capture>
    )
  if (step === 'may')
    return (
      <Stage
        page
        words={prompts.may}
        back={back}
        represents={represents}
        once
        finish={signing && !message ? () => listen(true) : undefined}
      >
        <WritingExample words={words || 'Hello.'} />
        {message && <p role="status">{message}</p>}
        <Actions>
          <button className="fm-go" disabled={pending} onClick={() => void permit(true)}>
            Open the switch
          </button>
          <button className="fm-or" disabled={pending} onClick={() => void permit(false)}>
            No, I’ll copy
          </button>
          {signing && message && (
            <button className="fm-quiet" disabled={pending} onClick={() => listen(true)}>
              Sign my answer
            </button>
          )}
        </Actions>
      </Stage>
    )
  if (step === 'thanks')
    return <Stage once words={prompts.thanks} represents={represents} finish={() => replace('here')} />
  return <NotchLesson signing={signing} back={back} finish={finish} represents={represents} />
}

function NotchLesson({ back, finish, represents, signing }: Pick<Setup, 'back' | 'finish' | 'represents' | 'signing'>) {
  const [ready, point] = useState(false)
  const yes = useCamera().yes && signing
  const { quiet } = useAudience()
  const learned = useEffectEvent(finish)
  const engine = useEngine()
  useEffect(() => {
    if (!ready || !yes || quiet) return
    engine.lesson.set('point')
    const stop = engine.lesson.hear(() => {
      if (engine.lesson.now() === 'learned') learned()
    })
    return () => {
      stop()
      // Learned, the notch says its last word about it and then ends it itself.
      if (engine.lesson.now() === 'point') engine.lesson.set(undefined)
    }
  }, [engine, ready, yes, quiet])
  return (
    <Stage
      words={ready && yes && !quiet ? 'Look, up there.' : prompts.here}
      once
      finish={() => point(true)}
      back={back}
      represents={represents}
    >
      <Actions>
        <button className="fm-go" onClick={finish}>
          Open Home
        </button>
      </Actions>
    </Stage>
  )
}
