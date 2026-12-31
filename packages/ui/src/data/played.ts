// Something that plays, signed: a tab they share with us, or a voice message or a video they give us. One at a time, and nothing of it is kept.
// A page can't hear by itself what a computer plays. So here they pick it. On a Mac, Kakite's own app does it with nothing to press.
import { asFault, type Fault } from '@kakite/core/faults'
import { browserEar, browserHears } from '@kakite/core/hearing/browser'
import { hearsAnySound, type Ear } from '@kakite/core/hearing/ear'
import { macEar } from '@kakite/core/hearing/mac'
import { micOfSound, type Mic } from '@kakite/core/hearing/mic'
import { PLAYS } from '@kakite/core/hearing/numbers'
import { onlyTalk, talksIn } from '@kakite/core/hearing/plays'
import { heardAs, soundIn } from '@kakite/core/hearing/sound-file'
import { ENGLISH } from '@kakite/core/languages'
import { isInSight, whenSightChanges } from '@kakite/core/signing/in-sight'
import { partsOf } from '@kakite/core/signing/to-sign'
import type { Talk } from '@kakite/core/talk/talk'
import { NO_VOICE } from '@kakite/core/talk/voice'
import type { QueryClient } from '@tanstack/react-query'
import { needsInternet } from './ask.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from './home-sounds.ts'
import { getReady } from './into.ts'
import { waysNow, whenLeft } from './me.ts'
import { shared } from './shared.ts'
import { hearFile, lookAtLeft } from './signing.ts'
import { makeTalk } from './talk.ts'
import { namesNow } from './things.ts'
import { device } from './this-device.ts'

const LOOKS_EVERY_MS = 500
const SMALL = { width: 340, height: 470 }
/** Whoever goes back to our page closes the small window too. After this it's known that they only closed it. */
const BACK_WITHIN_MS = 1_000
/** The last words come after the sound is over. */
const LAST_WORDS_MS = 4_000
/** The ear that knows a song has to be fetched the first time. */
const READY_WITHIN_MS = 8_000
/** A finger that moves along the line is only anywhere when it stays there. */
const LANDS_AFTER_MS = 300

export type Trouble =
  /** They picked something that comes without its sound. */
  | { is: 'no-sound' }
  /** The browser wants a press of its own for this. */
  | { is: 'press' }
  | { is: 'cant-open' | 'no-sound-in-it' | 'too-long'; name: string }
  /** Nobody seems to talk in it. They can have it written down all the same. */
  | { is: 'nobody'; name: string; anyway?: () => void }
  | { is: 'fault'; fault: Fault; again?: () => void }

export type Its = {
  talk: Talk
  from: 'tab' | 'file'
  name: string
  /** A file that plays here, and only here: nobody hears it from the speaker. */
  film?: HTMLVideoElement
  hasPicture: boolean
  /** All its words were there at once, before anything was signed. */
  isWhole: boolean
  /** They stopped sharing it, or the file came to its end. */
  isOver: boolean
  /** They closed the small window, and nobody could see the signer any more. */
  isShut?: boolean
  /** It's over, and there were no words in it. */
  nothing?: 'silent' | 'nobody' | undefined
  isRead: boolean
  /** It has signed for so long that it asks. */
  asks: boolean
  /** Why there are no words yet. */
  quiet?: 'silent' | 'nobody' | undefined
  /** A language that's being fetched, from 0 to 1. */
  getting?: number | undefined
}
type Here = {
  its?: Its
  /** The browser asks them which tab. */
  isPicking?: boolean
  /** A file on its way: `at` the browser, or at Sign-Speak. */
  comes?: { name: string; is: 'opening' | 'heard' }
  trouble?: Trouble
  /** They gave it somewhere else on the page. Its own place opens first. */
  waits?: File
  /** In front of everything else, so the signer stands beside the video. */
  small?: Window
}
const here = shared<Here>({})
export const usePlayed = here.useNow
const put = (to: Here) => {
  const { small } = here.now()
  here.set({ ...(small && !small.closed && { small }), ...to })
}
const change = (to: Partial<Its>) => {
  const { its } = here.now()
  if (its && Object.entries(to).some(([name, value]) => its[name as keyof Its] !== value))
    here.set({ ...here.now(), its: { ...its, ...to } })
}

export const giveSound = (file: File) => {
  stopPlayed()
  here.set({ waits: file })
}
/** The browser can hear any sound we give it, or the Mac does. */
export const hearsFiles = () => Boolean(device().ear) || (browserHears() && hearsAnySound())
/** In a browser on a computer. Kakite's own app on a Mac hears everything that plays there, with nothing to share. */
export const canShareTab = () =>
  device().app === 'web' && hearsFiles() && 'getDisplayMedia' in (navigator.mediaDevices ?? {})

/* ---------- the small window in front ---------- */

type InFront = { requestWindow: (size: { width: number; height: number }) => Promise<Window>; window: Window | null }
const inFront = () => (globalThis as { documentPictureInPicture?: InFront }).documentPictureInPicture
export const canStandInFront = () => inFront() !== undefined

/** Only in the middle of a press. */
export async function standInFront() {
  const { small } = here.now()
  if (small && !small.closed) return small
  const its = await inFront()
    ?.requestWindow(SMALL)
    .catch(() => undefined)
  if (!its) return undefined
  const { documentElement: ours } = document,
    { documentElement: theirs, head, body } = its.document
  for (const { name, value } of ours.attributes) theirs.setAttribute(name, value)
  body.className = document.body.className
  for (const one of document.querySelectorAll('style, link[rel="stylesheet"]')) head.append(one.cloneNode(true))
  its.document.title = 'Kakite'
  its.addEventListener(
    'pagehide',
    () => {
      if (here.now().small !== its) return
      const { small: _, ...rest } = here.now()
      here.set(rest)
      // Nobody would see what's signed, and it would go on hearing their tab.
      setTimeout(() => {
        const now = here.now().its
        if (now?.from === 'tab' && !now.isOver && !isInSight()) lets?.()
      }, BACK_WITHIN_MS)
    },
    { once: true },
  )
  here.set({ ...here.now(), small: its })
  return its
}

/* ---------- from the start to the end ---------- */

let ends: (() => void) | undefined,
  holds: ((is: boolean) => void) | undefined,
  /** Lets go of their tab. */ lets: (() => void) | undefined,
  /** Whatever was asked for before this is nobody's any more. */ round = 0
function letGo() {
  round += 1
  ends?.()
  ends = holds = lets = anyway = lands = replays = undefined
  clearTimeout(moving?.later)
  moving = undefined
}
/** It's gone, with every word of it. */
export function stopPlayed() {
  letGo()
  const { small } = here.now()
  here.set({})
  small?.close()
}
whenLeft(stopPlayed)
/** They sign, or Kakite signs to them. What plays waits, and goes on after that. */
export const holdPlayed = (is: boolean) => holds?.(is)

const NOBODY_HEARS: Ear = { lateMs: 0, again() {}, close() {} }
const NOTHING_HEARD: Mic = {
  level: () => undefined,
  sound: () => () => {},
  openRaw: async () => {},
  rawLevel: () => undefined,
  gone: () => () => {},
  close() {},
}

type Begins = Pick<Its, 'from' | 'name' | 'hasPicture'> & {
  film?: HTMLVideoElement
  /** Nothing: it's written down already. */ sound?: MediaStream
  /** Its sound goes to whoever writes it down, or not. */ hears?: (is: boolean) => void
  closes?: () => void
}
function begin(client: QueryClient, { sound, hears, closes, ...its }: Begins) {
  const { ear } = device(),
    mic = sound && micOfSound(sound),
    sieve = mic && onlyTalk(location.origin, mic.sound)
  const talk = makeTalk(client, {
    language: (mic && waysNow(client).languages[0]) ?? ENGLISH,
    ear: sieve?.through(ear ? macEar(ear, () => namesNow(client)) : browserEar) ?? (() => NOBODY_HEARS),
    call: { opens: async () => mic ?? NOTHING_HEARD, voice: NO_VOICE, isGreeted: true },
  })
  const letsSleep = staysAwake(),
    beganAt = performance.now(),
    { film } = its,
    waitsFor = new Set<'them' | 'sight'>(),
    isNow = () => here.now().its?.talk === talk
  // The Mac writes down one sound of ours at a time. Whoever listens for the door lets go of it meanwhile.
  const givesBack = ear && mic && takesTheEar(false)
  let signedMs = 0,
    goesOn = false,
    lookedAt = beganAt
  const waits = (why: 'them' | 'sight', is: boolean) => {
    if (is) {
      if (!waitsFor.size) {
        goesOn = film ? !film.paused : false
        film?.pause()
      }
      waitsFor.add(why)
    } else if (waitsFor.delete(why) && !waitsFor.size && goesOn) void film?.play().catch(() => {})
  }
  holds = (is) => {
    talk.hands(is ? 'up' : 'down')
    waits('them', is)
  }
  // Nobody would see who signs it.
  const stopsLooking = film && whenSightChanges(() => waits('sight', !isInSight()))
  /** Where in the film each of their sentences came. */
  const cameAt = new Map<string, number>(),
    places = () => {
      if (film) for (const { id } of talk.now.lines) if (!cameAt.has(id)) cameAt.set(id, film.currentTime)
    }
  const look = () => {
    sieve?.look()
    const { its: now } = here.now(),
      at = performance.now(),
      passed = Math.min(at - lookedAt, 2 * LOOKS_EVERY_MS)
    lookedAt = at
    if (now?.talk !== talk) return
    places()
    const plays = film ? !film.paused : !now.isOver
    change({ quiet: plays && !talk.now.lines.length && at - beganAt > PLAYS.saysSoAfterMs ? sieve?.quiet : undefined })
    if (talk.now.signer?.now.phase === 'signing') signedMs += passed
    if (signedMs >= PLAYS.asksAfterMs) {
      signedMs = 0
      talk.reads(true)
      change({ isRead: true, asks: true })
    }
  }
  const beat = setInterval(look, LOOKS_EVERY_MS)
  mic?.track.addEventListener('ended', () => change({ isOver: true }))
  lets = () => {
    mic?.close()
    if (isNow()) change({ isOver: true, isShut: true })
  }
  if (film && mic) {
    /** They went over a part of it, so not all of it was heard. */
    let hasGap = false
    const hearsAgain = (from: number) => {
      places()
      hears?.(true)
      talk.rewinds(talk.now.lines.filter(({ id }) => (cameAt.get(id) ?? from) >= from).map(({ id }) => id))
      change({ nothing: undefined })
    }
    film.addEventListener('play', () => {
      if (isNow()) change({ isOver: false })
    })
    film.addEventListener('ended', () => {
      if (!isNow()) return
      change({ isOver: true })
      setTimeout(() => {
        if (isNow() && here.now().its?.isOver && !talk.now.lines.length)
          change({ nothing: sieve?.quiet === 'silent' ? 'silent' : 'nobody' })
      }, LAST_WORDS_MS)
    })
    lands = (from, to) => {
      if (to > from) hasGap = true
      hearsAgain(to)
    }
    replays = (isHeardAnew = hasGap) => {
      film.currentTime = 0
      // All of it was heard. Played once more, nobody writes it down a second time.
      if (isHeardAnew) {
        hasGap = false
        hearsAgain(0)
      } else {
        hears?.(false)
        talk.allAgain()
      }
    }
  } else if (film) {
    // The picture and the signer stop together.
    film.addEventListener('pause', () => {
      if (!film.ended) talk.now.signer?.wait()
    })
    film.addEventListener('play', () => talk.now.signer?.goOn())
  }
  ends = () => {
    clearInterval(beat)
    stopsLooking?.()
    letsSleep()
    givesBack?.()
    sieve?.close()
    talk.end()
    mic?.close()
    closes?.()
  }
  anyway = sieve?.all
  put({ its: { ...its, talk, isWhole: !sound, isOver: !sound, isRead: false, asks: false } })
  talk.open()
  return { talk, ready: sieve?.ready }
}
let anyway: (() => void) | undefined,
  lands: ((from: number, to: number) => void) | undefined,
  replays: ((isHeardAnew?: boolean) => void) | undefined
/** They want its words, whatever the ear for songs says. */
export function writeAnyway() {
  const { its } = here.now()
  anyway?.()
  if (!its?.nothing) return change({ quiet: undefined })
  replays?.(true)
  void its.film?.play().catch(() => {})
}

/* ---------- a tab ---------- */

/** Newer than the types. Of a whole screen it takes the sound too, where the computer allows that. */
const WANTS: DisplayMediaStreamOptions & Record<'systemAudio' | 'selfBrowserSurface' | 'surfaceSwitching', string> = {
  video: { displaySurface: 'browser' },
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  systemAudio: 'include',
  selfBrowserSurface: 'exclude',
  surfaceSwitching: 'exclude',
}
export async function shareTab(client: QueryClient) {
  const { small: before } = here.now()
  // One small window for all of them. It's opened first: after their pick the press is used up.
  letGo()
  const mine = round
  here.set({ ...(before && !before.closed && { small: before }), isPicking: true })
  await standInFront()
  if (mine !== round) return
  let stream: MediaStream | undefined, why: string | undefined
  try {
    stream = await navigator.mediaDevices.getDisplayMedia(WANTS)
  } catch (error) {
    why = error instanceof DOMException ? error.name : 'broke'
  }
  // They closed it while the browser was still asking. What comes now is let go at once.
  if (mine !== round) {
    for (const one of stream?.getTracks() ?? []) one.stop()
    return
  }
  if (!stream) {
    if (why === 'NotAllowedError' || why === 'AbortError') stopPlayed()
    else put({ trouble: { is: 'press' } })
    return
  }
  const [sound] = stream.getAudioTracks()
  // Its picture is never looked at.
  for (const one of stream.getVideoTracks()) one.stop()
  if (!sound) {
    put({ trouble: { is: 'no-sound' } })
    return
  }
  begin(client, { from: 'tab', name: '', hasPicture: false, sound: new MediaStream([sound]) })
}

/* ---------- a file ---------- */

type How = {
  /** Nobody seemed to talk in it, and they want its words all the same. */ isAnyway?: boolean
  /** Its name at Sign-Speak. Tried again with the same one, it's paid for once. */ id?: string
}
export async function playFile(
  client: QueryClient,
  file: File,
  { isAnyway = false, id = crypto.randomUUID() }: How = {},
) {
  stopPlayed()
  const mine = round,
    { name } = file,
    isMine = () => mine === round,
    gone = new AbortController()
  let film: Opened | undefined
  // Also while it's only being opened: nobody wants the rest of it.
  ends = () => {
    gone.abort()
    film?.close()
  }
  put({ comes: { name, is: 'opening' } })
  film = await opened(file)
  if (!isMine()) return film?.close()
  if (hearsFiles()) {
    if (film) await playsHere(client, name, film, isMine)
    else put({ trouble: { is: 'cant-open', name } })
    return
  }
  try {
    needsInternet()
    const it = await soundIn(file)
    if (!isMine()) return
    const fails = (trouble: Trouble) => {
      film?.close()
      put({ trouble })
    }
    if (!it) return fails({ is: 'no-sound-in-it', name })
    if (it.seconds > PLAYS.longestSentS) return fails({ is: 'too-long', name })
    const nobody: Trouble = { is: 'nobody', name }
    if (!isAnyway) {
      const heard = await heardAs(file),
        talks = heard && (await talksIn(location.origin, heard, gone.signal))
      if (!isMine()) return
      if (talks === false) return fails({ ...nobody, anyway: () => void playFile(client, file, { isAnyway: true }) })
    }
    put({ comes: { name, is: 'heard' } })
    const words = await hearFile(client, id, it, gone.signal)
    void lookAtLeft(client)
    if (words === undefined || !isMine()) return
    const all = partsOf(words)
    if (!all.length) return fails(nobody)
    const { element, close } = film ?? {},
      hasPicture = Boolean(element?.videoWidth)
    if (!hasPicture) close?.()
    // Its words are here already, and nobody around them needs to hear it.
    if (element) element.muted = true
    const { talk } = begin(client, {
      from: 'file',
      name,
      hasPicture,
      ...(element && close && hasPicture && { film: element, closes: close }),
    })
    for (const { says } of all) talk.typed(says)
    if (hasPicture) void element?.play().catch(() => {})
  } catch (error) {
    film?.close()
    if (!isMine()) return
    const fault = asFault(error)
    put({
      trouble:
        fault.code === 'film-unreadable'
          ? { is: 'cant-open', name }
          : { is: 'fault', fault, ...(fault.again && { again: () => void playFile(client, file, { isAnyway, id }) }) },
    })
  }
}

type Opened = { element: HTMLVideoElement; close: () => void }
/** Nothing: this browser can't play it. */
async function opened(file: File): Promise<Opened | undefined> {
  const address = URL.createObjectURL(file),
    element = Object.assign(document.createElement('video'), { src: address, playsInline: true, preload: 'auto' })
  const close = () => {
    element.pause()
    element.removeAttribute('src')
    element.load()
    URL.revokeObjectURL(address)
  }
  const isOpen = await new Promise<boolean>((come) => {
    element.addEventListener('loadeddata', () => come(true), { once: true })
    element.addEventListener('error', () => come(false), { once: true })
  })
  if (isOpen) return { element, close }
  close()
  return undefined
}

/** It plays, and only we hear it: nothing comes out of the speaker. */
async function playsHere(client: QueryClient, name: string, { element, close }: Opened, isMine: () => boolean) {
  // Two people can be on one side each, and both of them are written down.
  const context = new AudioContext(),
    to = new MediaStreamAudioDestinationNode(context, { channelCount: 1, channelCountMode: 'explicit' }),
    from = context.createMediaElementSource(element)
  let isHeard = false
  const hears = (is: boolean) => {
    if (is === isHeard) return
    isHeard = is
    if (is) from.connect(to)
    else from.disconnect(to)
  }
  hears(true)
  // A video whose sound goes nowhere stands still. So it goes to the speaker too, with nothing left of it.
  from.connect(new GainNode(context, { gain: 0 })).connect(context.destination)
  element.addEventListener('play', () => {
    void context.resume().catch(() => {})
  })
  const { ready } = begin(client, {
    from: 'file',
    name,
    hasPicture: element.videoWidth > 0,
    film: element,
    sound: to.stream,
    hears,
    closes: () => {
      close()
      void context.close().catch(() => {})
    },
  })
  // A message of one word would be over before anybody can tell that it is one.
  await Promise.race([
    ready,
    new Promise((come) => {
      setTimeout(come, READY_WITHIN_MS)
    }),
  ])
  if (isMine()) await element.play().catch(() => {})
}

/** From its beginning, and all they said is signed once more. */
export function playAgain() {
  const { its } = here.now()
  if (!its) return
  if (its.isRead) readsPlayed(false)
  if (replays) replays()
  else {
    if (its.film) its.film.currentTime = 0
    its.talk.allAgain()
  }
  void its.film?.play().catch(() => {})
}
/** The button beside it. When it's over, all of it comes again. */
export function playOrPause(film: HTMLVideoElement) {
  if (film.ended) playAgain()
  else if (film.paused) void film.play().catch(() => {})
  else film.pause()
}

/* ---------- the way they want it ---------- */

let moving: { from: number; plays: boolean; later: ReturnType<typeof setTimeout> } | undefined
/** Somewhere else in it. What was said after that place comes again, so it's written down and signed again. */
export function moveTo(film: HTMLVideoElement, to: number) {
  clearTimeout(moving?.later)
  const { from, plays } = moving ?? { from: film.currentTime, plays: !film.paused }
  film.pause()
  film.currentTime = to
  moving = {
    from,
    plays,
    later: setTimeout(() => {
      moving = undefined
      lands?.(from, to)
      if (plays) void film.play().catch(() => {})
    }, LANDS_AFTER_MS),
  }
}

export function readsPlayed(is: boolean) {
  const { its } = here.now()
  if (!its) return
  its.talk.reads(is)
  change({ isRead: is, asks: false })
}
/** They speak this. Called in the middle of the press that says so. */
export function playedSpeaks(language: string) {
  const { its } = here.now()
  if (!its) return
  its.talk.speaks(language)
  const still = (part?: number) => {
    if (here.now().its?.talk === its.talk) change({ getting: part !== undefined && part < 1 ? part : undefined })
  }
  void getReady(language, still).then(
    () => still(),
    () => still(),
  )
}
