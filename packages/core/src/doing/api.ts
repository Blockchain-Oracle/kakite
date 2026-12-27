// Our own server's routes for doing things, as the two apps call them.
import { asJson, ask, type Call } from '../signing/ask'
import { askInParts } from '../signing/ask-parts'
import { type Found, type Plan, type PlanRequest, found, plan } from './contract'

const two = (n: number) => String(n).padStart(2, '0')
/** Their own clock, written the way a date box writes it. */
export const localTime = (at = new Date()) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`

export const planFor = ({ text, about, names, ...call }: Call & Pick<PlanRequest, 'text' | 'about' | 'names'>): Promise<Plan> => ask(plan, '/api/doing/plan', { ...call, ...asJson({ text, about, names, now: localTime() }) })

/** Finds something out, handing over the answer each time it grows. */
export const findOut = ({ question, about, base, signal }: Call & { question: string; about?: string }): AsyncGenerator<Found> =>
  askInParts(found, '/api/doing/find', { base, signal, ...asJson({ question, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, about }) })
