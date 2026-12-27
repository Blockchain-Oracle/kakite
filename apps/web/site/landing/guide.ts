import { useSyncExternalStore } from 'react'
import type { JobId } from './films'
import { LESS_MOVEMENT } from './show'

// For someone who just stays: when a part has shown what it has to show, the page moves on to the next one.
// The first touch, key, press or turn of the wheel stops it, and nothing starts it again but asking.

const PARTS = ['start', 'how', 'knows', 'check', 'languages', 'videos', 'places', 'questions'] as const
export type Part = (typeof PARTS)[number]

/** Parts without a scene of their own stay long enough to be read slowly. */
const READING_MS: Partial<Record<Part, number>> = { videos: 6_000, places: 8_000 }
const GLIDE_MS = 900
/** The line that says the page moves by itself stands here, at the bottom. Nothing worth seeing goes under it. */
const UNDER_IT = 80
const STOPS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

let at: number | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let frame = 0
let gliding: AbortController | undefined
const listeners = new Set<() => void>()

const tell = () => {
  for (const listener of listeners) listener()
}

export function stopGuide() {
  if (at === undefined) return
  at = undefined
  clearTimeout(timer)
  gliding?.abort()
  for (const kind of STOPS) removeEventListener(kind, stopGuide, true)
  document.removeEventListener('visibilitychange', readOn)
  tell()
}

const ease = (n: number) => (n < 0.5 ? 4 * n ** 3 : 1 - (-2 * n + 2) ** 3 / 2)

/** Moves the page by itself. The visitor's own hand always wins. */
export function glide(to: number, ms = GLIDE_MS) {
  gliding?.abort()
  if (Math.abs(to - scrollY) < 2) return
  const mine = (gliding = new AbortController())
  const { signal } = mine
  signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true })
  for (const kind of ['wheel', 'touchstart', 'keydown'] as const) addEventListener(kind, () => mine.abort(), { signal, passive: true })
  const from = scrollY
  let began = 0
  const step = (time: number) => {
    began ||= time
    const part = Math.min(1, (time - began) / ms)
    scrollTo({ top: from + (to - from) * ease(part), behavior: 'instant' })
    if (part < 1) frame = requestAnimationFrame(step)
    else mine.abort()
  }
  frame = requestAnimationFrame(step)
}

function readOn() {
  clearTimeout(timer)
  const part = at === undefined ? undefined : PARTS[at]
  const reading = part && READING_MS[part]
  if (reading && document.visibilityState === 'visible') timer = setTimeout(() => shown(part), GLIDE_MS + reading)
}

/** A part that holds still while the page scrolls knows its own place best. */
export const standAt: Partial<Record<Part, () => number>> = {}

/** Where to stand for a part: all of it in the middle if it fits, else its scene, else its top. */
function placeOf(part: Part) {
  if (part === 'start') return 0
  const known = standAt[part]
  if (known) return known()
  const anchor = document.getElementById(part)
  if (!anchor) return undefined
  const whole = document.querySelector(`[data-part="${part}"]`) ?? anchor
  const header = document.querySelector('.notch-bar')?.getBoundingClientRect().height ?? 0
  const room = innerHeight - header - UNDER_IT
  const fitting = [whole, whole.querySelector('[data-scene]')].find((el) => el && el.getBoundingClientRect().height <= room)
  const { top, height } = (fitting ?? whole).getBoundingClientRect()
  return scrollY + top - header - (fitting ? (room - height) / 2 : 16)
}

function goTo(next: number) {
  const part = PARTS[next]
  const place = part && placeOf(part)
  if (place === undefined) return stopGuide()
  at = next
  glide(place)
  if (next === PARTS.length - 1) timer = setTimeout(stopGuide, GLIDE_MS)
  else readOn()
  tell()
}

export function startGuide() {
  stopGuide()
  goTo(0)
  for (const kind of STOPS) addEventListener(kind, stopGuide, { capture: true, passive: true })
  document.addEventListener('visibilitychange', readOn)
}

/** Only for someone who arrived at the top and hasn't asked for less movement. */
export const mayGuide = () => scrollY < 8 && !location.hash && !matchMedia(LESS_MOVEMENT).matches

/** A part says it has shown everything. The page only moves if it is being shown around and stands there. */
export function shown(part: Part) {
  if (at !== undefined && PARTS[at] === part) goTo(at + 1)
}

/** How far along, from 0 to 1, or undefined when nobody is being shown around. */
export const useGuide = () =>
  useSyncExternalStore(
    (changed) => {
      listeners.add(changed)
      return () => listeners.delete(changed)
    },
    () => (at === undefined ? undefined : at / (PARTS.length - 1)),
    () => undefined,
  )

const jobAsks = new EventTarget()
/** The menu can ask the Mac for one job. */
export const askForJob = (job: JobId) => jobAsks.dispatchEvent(new CustomEvent('job', { detail: job }))
export function onJobAsked(answer: (job: JobId) => void) {
  const heard = (event: Event) => answer((event as CustomEvent<JobId>).detail)
  jobAsks.addEventListener('job', heard)
  return () => jobAsks.removeEventListener('job', heard)
}
