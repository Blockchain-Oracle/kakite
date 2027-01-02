import { useEffect, useEffectEvent, useState } from 'react'
import { readLocal, writeLocal } from '../engine/local.ts'
import { device } from '../engine/device.ts'
import type { Engine } from '../engine/engine.ts'
import type { Representative } from './prompts.ts'
import { useEngine } from '../use/provider.tsx'

export type Step =
  | 'hello'
  | 'camera'
  | 'capture'
  | 'type'
  | 'pick'
  | 'lent'
  | 'words'
  | 'wrong'
  | 'answer'
  | 'mail'
  | 'help'
  | 'offer'
  | 'keys'
  | 'may'
  | 'thanks'
  | 'here'
  | 'apps'
  | 'draft'
export const firstVisit = 'kakite-first-minute'
export const resumeAt = 'kakite-first-place'
const speaksForMe = 'kakite-speaks-for-me'
const safeStops: Step[] = ['hello', 'camera', 'type', 'pick', 'mail', 'help', 'offer', 'keys', 'may', 'here', 'apps']
const after: Partial<Record<Step, Step>> = {
  lent: 'pick',
  capture: 'camera',
  words: 'type',
  wrong: 'type',
  answer: 'mail',
  thanks: 'here',
  draft: 'help',
}

export const voiceForMe = () => {
  const name = readLocal(speaksForMe)
  return name === 'one' || name === 'two' || name === 'three' ? name : undefined
}
export const rememberVoice = (name: Representative | undefined) => writeLocal(speaksForMe, name ?? '')

export async function allowSuggestions(engine: Engine, yes: boolean) {
  if (device().sees) await device().sees?.set({ offers: yes, unasked: yes })
  engine.offers.turn(yes)
}

export const hasFinished = () => readLocal(firstVisit) === 'done'
export const usedBefore = () => hasFinished() || (!readLocal(resumeAt) && readLocal('kakite-camera') !== null)
export const rememberFinish = () => writeLocal(firstVisit, 'done')

// Never store a sentence, a practice reply, a pending permission or a live
// capture in a bookmark. Returning to the same place takes a fresh press.
function start(): Step {
  const saved = readLocal(resumeAt)
  return safeStops.find((step) => step === saved) ?? 'hello'
}
export function useJourney(exit: () => void, setup = false) {
  const engine = useEngine()
  const [trail, setTrail] = useState<Step[]>(() => {
    const saved = start()
    if (!setup || ['keys', 'may', 'here'].includes(saved)) return [saved]
    return [engine.camera.now().yes ? 'keys' : 'camera']
  })
  const [skips, setSkips] = useState(false)
  const step = trail.at(-1)!
  const go = (next: Step) => setTrail((history) => (history.at(-1) === next ? history : [...history, next]))
  const replace = (next: Step) => setTrail((history) => [...history.slice(0, -1), next])
  const back = () => {
    setSkips(false)
    if (setup && trail.length === 1) exit()
    else setTrail((history) => (history.length > 1 ? history.slice(0, -1) : ['hello']))
  }
  /** Past the practice, but not past the yes to the camera: it's asked here, so nothing in the app has to. */
  const skip = () => {
    if (engine.camera.now().yes) return exit()
    setSkips(true)
    go('camera')
  }
  useEffect(() => {
    writeLocal(resumeAt, after[step] ?? step)
  }, [step])
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.key !== 'Escape' ||
      document.querySelector('[role=dialog]')
    )
      return
    event.preventDefault()
    if (step === 'hello') skip()
    else back()
  })
  useEffect(() => {
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  return { step, go, replace, back, skip, skips }
}

const recheckInteractionMs = 250
export function useAdvance(delay: number | undefined, advance: () => void) {
  const next = useEffectEvent(advance)
  useEffect(() => {
    if (delay === undefined) return
    const advanceWhenFree = () => {
      if (document.hidden || document.querySelector('.fm-acts:is(:focus-within,:hover), [role=dialog]')) {
        id = setTimeout(advanceWhenFree, recheckInteractionMs)
      } else next()
    }
    let id = setTimeout(advanceWhenFree, delay)
    return () => clearTimeout(id)
  }, [delay])
}
