import type { KeyNow, NamedKey } from '@kakite/core/device'
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../data/this-device.ts'
import { prompts, type Representative } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import type { Step } from './journey.ts'

type Setup = {
  step: 'keys' | 'may' | 'thanks' | 'here'
  back: () => void
  finish: () => void
  next: (step: Step) => void
  replace: (step: Step) => void
  words: string
  represents: Representative | undefined
}

export function MacSetup({ step, back, finish, next, replace, words, represents }: Setup) {
  const { key, types, hearSign } = device()
  const [current, setCurrent] = useState<KeyNow>()
  const [choices, offer] = useState<NamedKey[]>([])
  const [message, tell] = useState('')
  const [pending, wait] = useState(false)
  const pressed = useEffectEvent(() => { if (step === 'keys') next('may') })
  const granted = useEffectEvent((on: boolean) => { if (step === 'may' && on) replace('thanks') })
  useEffect(() => {
    if (step !== 'keys' || !key) return
    void key.now().then(setCurrent)
    const off = key.hear(setCurrent)
    const stop = hearSign?.(() => pressed())
    return () => { off(); stop?.() }
  }, [step, key, hearSign])
  useEffect(() => {
    if (step !== 'may' || !types) return
    let active = true
    void types.now().then(on => { if (active) granted(on) })
    const unsubscribe = types.hear(on => granted(on))
    return () => { active = false; unsubscribe() }
  }, [step, types])
  async function pick(choice?: NamedKey) {
    if (!key) return
    try {
      if (choice) await key.set({ code: choice.code, with: choice.with })
      else await key.keep()
      setCurrent(await key.now())
      offer([])
      tell('')
    } catch { tell('Those keys aren’t available. Try another pair.') }
  }
  async function permit(yes: boolean) {
    if (!types) return
    wait(true)
    try {
      await types.set(yes)
      if (!yes) replace('here')
      else if (await types.now()) replace('thanks')
      else tell('Switch on Kakite in System Settings.')
    } catch { tell('I couldn’t open the switch. You can still copy.') }
    finally { wait(false) }
  }
  if (step === 'keys') return <Stage page back={back} words={current?.also ? prompts.taken : prompts.keys} represents={represents}>
    {current && <div className="fm-keys">{current.says.map((label, i) => <kbd key={i}>{label}</kbd>)}</div>}
    {current?.also && <p>{current.also} also opens with these keys.</p>}
    {message && <p role="status">{message}</p>}
    <Actions>
      {choices.map(option => <button className="fm-or" key={option.says.join()} onClick={() => void pick(option)}>{option.says.join(' + ')}</button>)}
      {!choices.length && <button className="fm-or" onClick={() => void key?.free().then(offer)}>Other keys</button>}
      {current?.also && <button className="fm-or" onClick={() => void pick()}>Keep these keys</button>}
      <button className="fm-quiet" onClick={() => next('may')}>Skip</button>
    </Actions>
  </Stage>
  if (step === 'may') return <Stage page words={prompts.may} back={back} represents={represents}>
    <div className="fm-pair">
      <div className="fm-paper"><header><img src="/first/mac-notes.webp" alt="" />Notes</header>{words}</div>
      <div className="switchrow"><img src="/first/kakite-icon.webp" alt="" />Kakite<span className="switch" aria-hidden /></div>
    </div>
    {message && <p role="status">{message}</p>}
    <Actions><button className="fm-go" disabled={pending} onClick={() => void permit(true)}>Open the switch</button>
      <button className="fm-or" disabled={pending} onClick={() => void permit(false)}>No, I’ll copy</button></Actions>
  </Stage>
  if (step === 'thanks') return <Stage once words={prompts.thanks} represents={represents} finish={() => replace('here')}>
    <Actions><button className="fm-quiet" onClick={() => replace('here')}>Skip</button></Actions></Stage>
  return <Stage words={prompts.here} back={back} represents={represents}>
    <Actions><button className="fm-go" onClick={finish}>Open Home</button></Actions>
  </Stage>
}
