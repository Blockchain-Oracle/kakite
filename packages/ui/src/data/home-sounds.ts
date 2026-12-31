// Sounds at home they want to know about. What it learned stays on this device: every microphone hears the same door in its own way, and nobody else has to know what their home sounds like.
// One window of this device listens, and all of them know what it heard.
import { asFault, Fault } from '@kakite/core/faults'
import { isPhone } from '@kakite/core/hearing/ear'
import { openHomeEar } from '@kakite/core/hearing/home-ear'
import {
  isIt,
  learned,
  withMoment,
  type KnownSound,
  type SoundLook,
  type Usual,
} from '@kakite/core/hearing/known-sounds'
import { openRoom } from '@kakite/core/hearing/mic'
import { HEARS } from '@kakite/core/hearing/numbers'
import { useEffect } from 'react'
import { staysAwake } from './awake.ts'
import { change, forget, read } from './device.ts'
import { canHearNames, nameEar } from './name-ear.ts'
import { shared } from './shared.ts'
import { device } from './this-device.ts'
import { whenLeft } from '../engine/leaving.ts'

export type HomeSound = KnownSound & {
  id: string
  /** What they call it: "the kettle". The usual ones have none. */ name: string
  isOn: boolean
}
/** `called`: what people call them. It's only listened for where nothing they say leaves the computer. `isTalk`: somebody who talks to them brings Kakite up. */
type Kept = { sounds: HomeSound[]; called: string; isCalled: boolean; isTalk: boolean }
const NAME = 'kakite-home-sounds',
  NOTHING: Kept = { sounds: [], called: '', isCalled: false, isTalk: false }
/** There from the start, and off. */
export const USUAL: readonly Usual[] = ['knock', 'bell', 'baby']
const usualOne = (usual: Usual): HomeSound => ({
  id: usual,
  usual,
  name: '',
  isOn: false,
  prints: [],
  later: [],
  not: [],
})
/** Its own name for the one that's them. */
export const THEIR_NAME = 'name'
/** And for somebody who talks to them. */
export const TALKING = 'talking'

/** `waits`: somebody else uses the ear right now, a talk or a lesson. `asleep`: the page may not hear before it was pressed once. */
export type HomeNow = {
  is: 'off' | 'waits' | 'starts' | 'on' | 'asleep' | 'battery' | 'wrong'
  why?: Fault | undefined
}
/** `at`: the first time, and `last` the newest. `words`: what was said with their name in it. */
export type Heard = {
  id: string
  sound: string
  usual?: Usual | undefined
  name: string
  at: number
  last: number
  times: number
  prints: readonly Float32Array[]
  words?: string | undefined
}

const kept = shared<Kept | undefined>(undefined),
  now = shared<HomeNow>({ is: 'off' }),
  heard = shared<readonly Heard[]>([]),
  missed = shared<{ from: number; to: number } | undefined>(undefined),
  nameless = shared<Fault | undefined>(undefined)
export const useHomeNow = now.useNow,
  useHeard = heard.useNow,
  useMissed = missed.useNow,
  /** Why it can't hear their name, though it hears everything else. */ useNameless = nameless.useNow
export const missedSeen = () => missed.set(undefined)

/* ---------- all windows of this device ---------- */

type News =
  | { kept: true }
  | { nameless: Fault['code'] | undefined }
  | { now: HomeNow }
  | { heard: readonly Heard[] }
  | { asks: true }
  | { again: true; anyway?: boolean }
  | { talked: true }
const windows = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(NAME)
let isListener = false,
  nudge: (() => void) | undefined,
  isAnyway = false
const load = async () => kept.set({ ...NOTHING, ...(await read<Kept>(NAME)) })
/** A fault loses what it is on the way to another window, all but its name. */
const asNews = ({ is, why }: HomeNow) => ({ now: { is, ...(why && { why: { code: why.code } }) } }) as News
windows?.addEventListener('message', ({ data }: MessageEvent<News>) => {
  if ('kept' in data) return void load()
  if ('talked' in data) return talked()
  if ('nameless' in data) return nameless.set(data.nameless && new Fault(data.nameless))
  if ('heard' in data) {
    for (const one of heard.now()) if (!data.heard.some(({ id }) => id === one.id)) rests(one)
    return heard.set(data.heard)
  }
  if ('now' in data)
    return isListener
      ? undefined
      : now.set({ is: data.now.is, ...(data.now.why && { why: new Fault(data.now.why.code) }) })
  if ('again' in data) return isListener ? again(data.anyway) : undefined
  if (isListener) {
    windows.postMessage(asNews(now.now()))
    windows.postMessage({ heard: heard.now() } satisfies News)
    windows.postMessage({ nameless: nameless.now()?.code } satisfies News)
  }
})
const put = (to: HomeNow) => {
  if (to.is === now.now().is && to.why?.code === now.now().why?.code) return
  now.set(to)
  windows?.postMessage(asNews(to))
}
/** One that never will is switched off, so the microphone isn't open for nothing. */
const NEVER: Fault['code'][] = ['mac-too-old', 'cant-hear-that']
function cannotName(why: Fault | undefined) {
  if (why?.code === nameless.now()?.code) return
  nameless.set(why)
  windows?.postMessage({ nameless: why?.code } satisfies News)
  if (why && NEVER.includes(why.code)) void setCalled({ isCalled: false })
}
/** Switched on. It says why, when this computer can't. */
export async function turnName(to: Pick<Kept, 'called'>, language: string) {
  // There's one hearing on the Mac, and a talk that's going on needs it.
  const why = (await isEarInUse()) ? undefined : await canHearNames(language)
  cannotName(why)
  if (why && NEVER.includes(why.code)) return why
  await setCalled({ ...to, isCalled: true })
  return undefined
}
const show = (to: readonly Heard[]) => {
  heard.set(to)
  windows?.postMessage({ heard: to } satisfies News)
}

/** What's on, and everything it learned. */
export function useHomeSounds() {
  const its = kept.useNow()
  useEffect(() => {
    if (!kept.now()) void load()
    windows?.postMessage({ asks: true } satisfies News)
  }, [])
  const sounds = its?.sounds ?? [],
    usual = USUAL.map((one) => sounds.find(({ id }) => id === one) ?? usualOne(one)),
    own = sounds.filter((one) => !one.usual)
  return {
    isLoading: !its,
    usual,
    own,
    called: its?.called ?? '',
    isCalled: Boolean(its?.isCalled && device().home?.name),
    isTalk: Boolean(its?.isTalk),
    isAny: Boolean(
      its &&
      (its.isTalk || sounds.some(({ isOn }) => isOn) || (its.isCalled && its.called.trim() && device().home?.name)),
    ),
  }
}
async function edit(to: (now: Kept) => Kept) {
  await change<Kept>(NAME, (is) => to({ ...NOTHING, ...is }))
  await load()
  windows?.postMessage({ kept: true } satisfies News)
}
export const setSound = (id: string, to: Partial<HomeSound>) =>
  edit((all) => {
    const was =
      all.sounds.find((one) => one.id === id) ?? (USUAL.includes(id as Usual) ? usualOne(id as Usual) : undefined)
    return was
      ? {
          ...all,
          sounds: [...all.sounds.filter((one) => one !== was), { ...was, ...to }].toSorted((a, b) =>
            a.id < b.id ? -1 : 1,
          ),
        }
      : all
  })
export const newSound = async (name: string, prints: Float32Array[]) => {
  const id = crypto.randomUUID()
  await edit((all) => ({ ...all, sounds: [...all.sounds, { id, name, isOn: true, prints, later: [], not: [] }] }))
  return id
}
export const dropSound = (id: string) => edit((all) => ({ ...all, sounds: all.sounds.filter((one) => one.id !== id) }))
export const setCalled = (to: Partial<Pick<Kept, 'called' | 'isCalled'>>) => edit((all) => ({ ...all, ...to }))
export const setTalk = (isTalk: boolean) => edit((all) => ({ ...all, isTalk }))
/** They sign out, or delete everything: this goes too. */
whenLeft(() => {
  nameless.set(undefined)
  void forget(NAME).then(() => {
    kept.set(NOTHING)
    show([])
    windows?.postMessage({ kept: true } satisfies News)
  })
})

/** They pressed something under "Maybe a knock?". What it learns from that, every window knows. */
export function answered(one: Heard, wasIt: boolean) {
  rests(one)
  show(heard.now().filter(({ id }) => id !== one.id))
  const { prints } = one
  if (one.sound === THEIR_NAME || one.sound === TALKING || !prints.length) return
  void edit((all) => ({
    ...all,
    sounds: (all.sounds.some(({ id }) => id === one.sound)
      ? all.sounds
      : one.usual
        ? [...all.sounds, usualOne(one.usual)]
        : all.sounds
    ).map((its) => (its.id === one.sound ? learned(its, prints, wasIt) : its)),
  }))
}

/* ---------- who has the ear ---------- */

/** Whoever listens for the door has the first one. Everybody who talks or teaches has the second, and that can be several, in several windows. */
const EAR = 'kakite-home-ear',
  IN_USE = 'kakite-ear-in-use'
/** Somebody talks to them or learns a sign, in any window of this device. */
export const isEarInUse = async () =>
  Boolean((await navigator.locks?.query())?.held?.some((one) => one.name === IN_USE))
/** A talk and a lesson take it. When the last of them is over, or its window is gone, it listens for the door again. `isTalk`: somebody was there, and may still be, so that isn't news right after it. */
export function takesTheEar(isTalk = true): () => void {
  const over = Promise.withResolvers<void>()
  let isOver = false
  void navigator.locks
    ?.request(IN_USE, { mode: 'shared' }, () => {
      if (isOver) return undefined
      // That's how whoever listens hears of it.
      void navigator.locks.request(EAR, { steal: true }, () => {}).catch(() => {})
      return over.promise
    })
    .catch(() => {})
  return () => {
    isOver = true
    over.resolve()
    if (isTalk) {
      talked()
      windows?.postMessage({ talked: true } satisfies News)
    }
  }
}
/** Until nobody talks or teaches, in any window. */
async function untilFree(gone: AbortSignal) {
  if (await navigator.locks.request(IN_USE, { ifAvailable: true }, Boolean)) return
  put({ is: 'waits' })
  await navigator.locks.request(IN_USE, { signal: gone }, () => {})
}
/** They changed something: the switch beside the address, the charger, or "Listen anyway". */
export function again(anyway?: boolean) {
  if (anyway) isAnyway = true
  if (isListener) nudge?.()
  else windows?.postMessage({ again: true, ...(anyway && { anyway }) } satisfies News)
}

type Battery = EventTarget & { level: number; charging: boolean }
const isLow = (its: Battery | undefined) => Boolean(its && !its.charging && its.level <= HEARS.battery)
/** Only what they said yes to before. Nobody is asked for a microphone by a page that just opened. */
async function inTheWay(pressed: boolean): Promise<Fault | undefined> {
  if (pressed) return undefined
  const state = await navigator.permissions?.query({ name: 'microphone' as PermissionName }).then(
    (its) => its.state,
    () => undefined,
  )
  return state === 'granted' ? undefined : new Fault(state === 'denied' ? 'mic-off' : 'mic-ask')
}

/** Until something changes, or so much time is over. */
const waitsFor = (ms?: number) =>
  new Promise<void>((done) => {
    const late = ms === undefined ? undefined : setTimeout(done, ms)
    nudge = () => {
      clearTimeout(late)
      done()
    }
  })
const looked = () => nudge?.()

/** A phone's browser stops hearing the moment it's behind something else. */
const isBehind = () => isPhone() && document.hidden

/** Listens until it's told not to. `language`: what's most likely spoken around them. `isLoud`: this computer plays something or is in a call, so who talks doesn't have to be in the room. */
export function listens(language: () => string, isLoud: () => boolean = () => false): () => void {
  recent = []
  /** Whose turn it is. Taken away in the middle, what still runs from before knows that it's over. */
  let turn = 0
  let isOver = false,
    close: (() => void) | undefined,
    pressed = pressedOn,
    battery: Battery | undefined,
    awayFrom = 0
  pressedOn = false
  const over = new AbortController(),
    gaveUp = Promise.withResolvers<void>()
  const front = () => {
    if (!isPhone()) return
    if (document.hidden) {
      if (close) awayFrom = Date.now()
      close?.()
    } else {
      if (awayFrom && Date.now() - awayFrom > HEARS.againAfterMs) missed.set({ from: awayFrom, to: Date.now() })
      awayFrom = 0
    }
    nudge?.()
  }
  const plugged = () => {
    if (battery?.charging) isAnyway = false
    if (isLow(battery) && !isAnyway) close?.()
    nudge?.()
  }
  let permission: PermissionStatus | undefined
  void navigator.permissions
    ?.query({ name: 'microphone' as PermissionName })
    .then((its) => {
      if (isOver) return
      permission = its
      its.addEventListener('change', looked)
    })
    .catch(() => {})
  void (navigator as { getBattery?: () => Promise<Battery> })
    .getBattery?.()
    .then((its) => {
      if (isOver) return
      battery = its
      for (const what of ['levelchange', 'chargingchange']) its.addEventListener(what, plugged)
      plugged()
    })
    .catch(() => {})
  document.addEventListener('visibilitychange', front)
  navigator.mediaDevices?.addEventListener('devicechange', looked)

  /** One time with the ear open. It ends when something takes the microphone, or it isn't wanted any more. */
  async function session(isMine: () => boolean) {
    if (isLow(battery) && !isAnyway) {
      put({ is: 'battery' })
      await waitsFor()
      return
    }
    const not = await inTheWay(pressed)
    if (!isMine()) return
    if (not) {
      put({ is: 'wrong', why: not })
      await waitsFor()
      pressed = true
      return
    }
    put({ is: 'starts' })
    const ends = Promise.withResolvers<Fault | undefined>(),
      name = nameEar({
        language,
        called: () => {
          const its = kept.now()
          return its?.isCalled ? its.called : ''
        },
        cannot: cannotName,
        hears: (words) => found({ sound: THEIR_NAME, name: '', words, prints: [] }),
      })
    /** A phone's screen stays on only while it really listens. */
    let sleepAgain: (() => void) | undefined
    try {
      const ear = await openHomeEar({
        looks: (look) => {
          if (isMine()) {
            looks(look, isLoud())
            name?.look(look)
          }
        },
        ...(name && { pieces: name.piece }),
        hears: (is) => {
          if (isMine()) put({ is: is ? 'on' : 'asleep' })
        },
        gone: (why) => ends.resolve(why),
      })
      const shut = () => {
        if (close === shut) close = undefined
        ear.close()
        ends.resolve(undefined)
      }
      // Somebody took the ear while it was opening, or the battery went down.
      if (isMine() && (!isLow(battery) || isAnyway)) {
        close = shut
        if (isPhone()) sleepAgain = staysAwake()
      } else shut()
    } catch (error) {
      ends.resolve(asFault(error))
    }
    pressed = false
    const why = await ends.promise
    sleepAgain?.()
    name?.close()
    if (!why || !isMine()) return
    close = undefined
    put({ is: 'wrong', why })
    // Another app may give the microphone back, and it isn't a press that says so.
    await waitsFor(why.code === 'mic-off' ? undefined : HEARS.againAfterMs)
    pressed = why.code === 'mic-off'
  }
  async function mine() {
    const its = (turn += 1)
    isListener = true
    for (const isMine = () => !isOver && turn === its && !isBehind(); isMine();) await session(isMine)
    if (turn === its) isListener = false
  }
  void (async () => {
    for (const goesOn = () => !isOver; goesOn();) {
      // Another tab of a phone may be the one in front, so this one doesn't keep the ear for itself.
      if (isBehind()) {
        await waitsFor()
        continue
      }
      if (!navigator.locks) {
        await mine()
        continue
      }
      const taken = new AbortController()
      try {
        await navigator.locks.request(EAR, { signal: over.signal }, async () => {
          await untilFree(AbortSignal.any([taken.signal, over.signal])).catch(() => {})
          if (!taken.signal.aborted && !isOver) await Promise.race([mine(), gaveUp.promise])
        })
      } catch {
        taken.abort()
        if (isOver) return
        // Somebody took it. So this waits in the line, and has it back when they've finished.
        turn += 1
        isListener = false
        close?.()
        nudge?.()
        put({ is: 'waits' })
      }
    }
  })()
  return () => {
    isOver = true
    gaveUp.resolve()
    over.abort()
    close?.()
    nudge?.()
    permission?.removeEventListener('change', looked)
    for (const what of ['levelchange', 'chargingchange']) battery?.removeEventListener(what, plugged)
    document.removeEventListener('visibilitychange', front)
    navigator.mediaDevices?.removeEventListener('devicechange', looked)
    if (isListener) {
      put({ is: 'off' })
      isListener = false
    }
  }
}
/** The next time it begins, it may ask for the microphone, because they pressed for it. */
let pressedOn = false
export async function mayAsk(): Promise<Fault | undefined> {
  pressedOn = true
  try {
    // Asked in the window they're looking at. The one that listens can be another one, and a question there isn't seen.
    const room = await openRoom()
    for (const one of room.getTracks()) one.stop()
  } catch (error) {
    again()
    return asFault(error)
  }
  again()
  return undefined
}

/* ---------- what was that? ---------- */

let before: SoundLook | undefined
/** When each was heard last, and when they last said they know. */
const lastAt = new Map<string, number>(),
  restsUntil = new Map<string, number>()
/** Was it talk, in the last few looks? */
let recent: boolean[] = []
function looks(look: SoundLook, isLoud: boolean) {
  recent =
    kept.now()?.isTalk && !isLoud
      ? [...recent, look.talk > HEARS.talk.from && look.music < HEARS.talk.music].slice(-HEARS.talk.looks)
      : []
  if (recent.filter(Boolean).length >= HEARS.talk.of) found({ sound: TALKING, name: '', prints: [] })
  const best = (kept.now()?.sounds ?? [])
    .filter(({ isOn }) => isOn)
    .map((sound) => ({ sound, sure: isIt(sound, look, before) }))
    .filter((one) => one.sure !== undefined)
    .toSorted((a, b) => b.sure! - a.sure!)[0]
  before = look
  if (best) found({ sound: best.sound.id, usual: best.sound.usual, name: best.sound.name, prints: [look.print] })
}
function found(one: Omit<Heard, 'id' | 'at' | 'last' | 'times'>) {
  const at = Date.now(),
    all = heard.now(),
    open = all.find(({ sound }) => sound === one.sound),
    was = lastAt.get(one.sound) ?? 0
  lastAt.set(one.sound, at)
  const goesOn = at - was < HEARS.goesOnMs
  if (open)
    return show(
      all.map((its) =>
        its === open
          ? {
              ...its,
              last: at,
              times: goesOn ? its.times : its.times + 1,
              prints: one.prints.reduce(withMoment, its.prints),
              ...(one.words && { words: one.words }),
            }
          : its,
      ),
    )
  // They've seen it. A baby goes on crying, and that isn't news.
  if (at < (restsUntil.get(one.sound) ?? 0)) {
    if (goesOn) restsUntil.set(one.sound, Math.max(restsUntil.get(one.sound)!, at + HEARS.goesOnMs))
    return
  }
  show([{ ...one, id: crypto.randomUUID(), at, last: at, times: 1 }, ...all])
}
const talked = () => {
  restsUntil.set(TALKING, Date.now() + HEARS.rests.talk)
}
/** From the moment they've seen it. */
function rests(one: Heard) {
  restsUntil.set(
    one.sound,
    Date.now() + HEARS.rests[one.sound === THEIR_NAME ? 'name' : one.sound === TALKING ? 'talk' : (one.usual ?? 'own')],
  )
}
