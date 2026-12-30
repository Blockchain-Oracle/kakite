import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../data/this-device.ts'
import type { Representative } from './prompts.ts'

export type Step = 'hello' | 'camera' | 'capture' | 'type' | 'pick' | 'preview' | 'represent' | 'words' | 'wrong' | 'answer' | 'mail' | 'help' | 'size' | 'offer' | 'keys' | 'may' | 'thanks' | 'here' | 'apps'
export const firstVisit = 'kakite-first-minute'
export const resumeAt = 'kakite-first-place'
const speaksForMe = 'kakite-speaks-for-me'
const suggestions = 'kakite-suggestions'
const safeStops: Step[] = ['hello', 'camera', 'type', 'pick', 'mail', 'help', 'offer', 'keys', 'may', 'here', 'apps']
const after: Partial<Record<Step, Step>> = { preview: 'pick', represent: 'type', capture: 'camera', words: 'type', wrong: 'type', answer: 'mail', size: 'help', thanks: 'here' }

export function readLocal(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
export function writeLocal(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* Private windows can forget this visit. */ }
}

export const voiceForMe = () => {
  const name = readLocal(speaksForMe)
  return name === 'one' || name === 'two' || name === 'three' ? name : undefined
}
export const rememberVoice = (name: Representative) => writeLocal(speaksForMe, name)

export async function allowSuggestions(yes: boolean) {
  if (device().sees) await device().sees?.set({ offers: yes })
  writeLocal(suggestions, yes ? 'yes' : 'no')
}
export const wantsSuggestions = () => readLocal(suggestions) === 'yes'

export const hasFinished = () => readLocal(firstVisit) === 'done'
export const usedBefore = () => hasFinished() || (!readLocal(resumeAt) && readLocal('kakite-camera') !== null)
export const rememberFinish = () => writeLocal(firstVisit, 'done')

// Never store a sentence, a practice reply, a pending permission or a live
// capture in a bookmark. Returning to the same place takes a fresh press.
function start(): Step {
  const saved = readLocal(resumeAt)
  return safeStops.find(step => step === saved) ?? 'hello'
}
export function useJourney(exit: () => void) {
  const [trail, setTrail] = useState<Step[]>(() => [start()])
  const step = trail.at(-1)!
  const go = (next: Step) => setTrail(history => history.at(-1) === next ? history : [...history, next])
  const replace = (next: Step) => setTrail(history => [...history.slice(0, -1), next])
  const back = () => setTrail(history => history.length > 1 ? history.slice(0, -1) : ['hello'])
  useEffect(() => { writeLocal(resumeAt, after[step] ?? step) }, [step])
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.key !== 'Escape' || document.querySelector('[role=dialog]')) return
    event.preventDefault()
    if (step === 'hello') exit()
    else back()
  })
  useEffect(() => {
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  return { step, go, replace, back }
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
