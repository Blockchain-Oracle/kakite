// One call, from the first press to its notes. It lives outside the screens, so the captions go on in a small window,
// under the Mac's camera or behind another tab.
import { A_VOICE, ABOUT_CALL_MS, CALL_SAVED_AFTER_MS, COME_BACK_AFTER_MS, LEAST_FOR_NOTES_WORDS, LET_THEM_FINISH_MS, NO_SOUND_AFTER_MS, QUIET_AFTER_MS, QUIET_ENDS_IT_MS, type SoundFrom, type Voice, WATCHING_ENDS_AFTER_MS, type Way } from '../constants/calls'
import type { Language } from '../i18n'
import { type Failure, SigningError, isFinal } from '../signing/contract'
import type { Line } from '../signing/line'
import { type CallAbout, spelledIn } from './about'
import { sayAloud, writeNotes } from './api'
import type { Notes } from './contract'
import { type CallLine, openCallLine } from './line'
import { type Said, heard, isTalking, settle, talkOf, wordsOfTheirs } from './said'
import { type MacSound, type Sound, SoundError, type SoundTrouble, openSound } from './sound'
import { type KeptCall, keepCall, updateCall } from './store'

export type CallTrouble = SoundTrouble | Failure | 'hearing-used'

export type CallNow = {
  step: 'rest' | 'asking' | 'opening' | 'queue' | 'on' | 'back' | 'over'
  from?: SoundFrom
  id: string
  /** When it began, by this device's clock. Everything said is timed from here. */
  startedAt: number
  /** How long it went on, once it's over. */
  seconds: number
  queue?: number | null
  said: readonly Said[]
  /** Nobody has talked for a while, or nothing has come through at all. */
  quiet?: 'nobody' | 'no-sound'
  /** She signs what they say. */
  isSigned: boolean
  /** The sentence she's on. */
  signing?: string
  film?: MediaStream
  /** Our voice is saying this aloud now. */
  saying?: string
  /** All of today's signing is used. The captions go on. */
  isSigningUsed: boolean
  trouble?: CallTrouble
  notes?: Notes
  /** How far the notes are. "short" means there was too little to sum up. */
  writing?: 'waiting' | 'failed' | 'short'
  isKept: boolean
  /** What their calendar calls it, and who's in it. */
  about?: CallAbout
  /** Captions for a video or anything else that talks. Nobody is waiting for an answer, and nothing is kept unless they say so. */
  isWatching?: boolean
}

/** Before anything has begun, and on the server. */
export const NO_CALL: CallNow = { step: 'rest', id: '', startedAt: 0, seconds: 0, said: [], isSigned: false, isSigningUsed: false, isKept: false }
const LISTEN_CHECK_MS = 400

type Options = { base?: string; language: Language; mayKeep: () => boolean; /** Names they taught us, with the ones this call is about. */ hintNow?: (names: readonly string[]) => string | undefined; mac?: MacSound; /** A call is over and kept. */ onOver?: () => void }
export type StartCall = { from: SoundFrom; deviceId?: string; isWatching?: boolean; /** What it's about, as far as this device knows. */ about?: Promise<CallAbout> }
/** `playing` is where a video's sound comes from here. */
export const asStart = (way: Way, playing: SoundFrom): StartCall => (way === 'watch' ? { from: playing, isWatching: true } : { from: way })
export type CallDesk = ReturnType<typeof createCallDesk>

export function createCallDesk({ base, language, mayKeep, hintNow, mac, onOver }: Options) {
  let now = NO_CALL
  let sound: (Sound & { begin: () => void }) | undefined
  let line: CallLine | undefined
  let ears: ReturnType<typeof setInterval> | undefined
  let comingBack: ReturnType<typeof setTimeout> | undefined
  let saving: ReturnType<typeof setTimeout> | undefined
  let voice: AbortController | undefined
  let tries = 0
  /** Any sound at all has come through, if only a hiss. */
  let hasHeard = false
  /** When somebody last spoke. Words count as much as loudness, or a quiet speaker would be taken for silence. */
  let lastVoice = 0
  /** Goes up with every call, so whatever is still on its way from the last one can tell. */
  let take = 0
  const listeners = new Set<() => void>()

  const set = (next: Partial<CallNow>) => {
    now = { ...now, ...next }
    for (const listener of listeners) listener()
  }
  const clock = () => performance.timeOrigin + performance.now() - now.startedAt

  const kept = (): KeptCall => ({ id: now.id, at: now.startedAt, seconds: Math.round(now.step === 'over' ? now.seconds : clock() / 1_000), from: now.from ?? 'mic', said: settle(now.said), notes: now.notes, about: now.about, isWatched: now.isWatching, isOver: now.step === 'over' })
  const save = async () => {
    clearTimeout(saving)
    saving = undefined
    if (now.from === 'example' || now.said.length === 0 || (now.isWatching && !now.isKept) || !mayKeep()) return
    const store = now.isKept ? updateCall : keepCall
    await store(kept()).then(
      () => now.isKept || set({ isKept: true }),
      () => set({ isKept: false }),
    )
  }
  // Closing the page mustn't cost them the last thing that was said.
  const saveNow = () => void (saving !== undefined && save())
  const changeSaid = (said: readonly Said[]) => {
    set({ said, quiet: undefined })
    saving ??= setTimeout(() => void save(), CALL_SAVED_AFTER_MS)
  }

  /** Watches how loud it is, so silence is never mistaken for a fault, or the other way round. */
  function listenFor(from: Sound) {
    const since = performance.now()
    lastVoice = since
    let hasSound = false
    clearInterval(ears)
    ears = setInterval(() => {
      if (now.step !== 'on') return
      const level = from.level()
      const at = performance.now()
      if (level !== undefined) hasSound = hasHeard = true
      if ((level ?? 0) > A_VOICE || now.saying) lastVoice = at
      const quiet = !hasSound && at - since > NO_SOUND_AFTER_MS ? 'no-sound' : hasSound && at - lastVoice > QUIET_AFTER_MS ? 'nobody' : undefined
      if (quiet !== now.quiet) set({ quiet })
      if (at - lastVoice > (now.isWatching ? WATCHING_ENDS_AFTER_MS : QUIET_ENDS_IT_MS)) void end(now.isWatching ? undefined : 'went-quiet')
    }, LISTEN_CHECK_MS)
  }

  function openLine() {
    const mine = take
    const isMine = () => mine === take
    const opened = openCallLine({
      base,
      hint: hintNow?.(spelledIn(now.about ?? {})),
      onSaid: (said) => {
        if (!isMine()) return
        lastVoice = performance.now()
        changeSaid(heard(now.said, { ...said, now: clock() }))
      },
      onSigning: (signing) => isMine() && set({ signing }),
      onAvatar: (film) => isMine() && set({ film }),
      onQueue: (queue) => isMine() && now.step !== 'back' && set({ step: now.step === 'asking' ? 'asking' : 'queue', queue }),
      onLeft: ({ left, hearing }) => {
        if (!isMine() || now.step === 'over') return
        const isSigningUsed = left <= 0
        if (isSigningUsed && now.isSigned) sign(false)
        if (isSigningUsed !== now.isSigningUsed) set({ isSigningUsed })
        if (hearing <= 0) void end('hearing-used')
      },
      onLost: (why) => {
        if (!isMine() || line !== opened || now.step === 'over' || now.step === 'rest') return
        line = undefined
        if (isFinal(why)) return void end(why === 'your-day-used' || why === 'day-used' ? 'hearing-used' : why)
        comeBack()
      },
    })
    line = opened
    opened.interpret(now.isSigned)
    return opened
  }

  /** The line dropped. The hole it leaves is marked, and it comes back by itself. */
  function comeBack() {
    const wasOn = now.step === 'on'
    const said = settle(now.said)
    set({
      step: now.step === 'asking' ? 'asking' : wasOn || now.step === 'back' ? 'back' : 'opening',
      film: undefined,
      signing: undefined,
      said: wasOn ? [...said, { id: crypto.randomUUID(), by: 'gap', at: clock() }] : said,
    })
    const wait = COME_BACK_AFTER_MS[Math.min(tries, COME_BACK_AFTER_MS.length - 1)]
    tries++
    clearTimeout(comingBack)
    comingBack = setTimeout(() => {
      if (sound) void follow(sound)
      else openLine()
    }, wait)
  }

  /** Joins the sound to the line, whichever of the two was ready last. */
  async function follow(from: Sound & { begin: () => void }) {
    const mine = take
    const using = line ?? openLine()
    try {
      await using.hear(from.track)
    } catch {
      return // `onLost` has said so already.
    }
    if (mine !== take || line !== using) return
    tries = 0
    const isFirst = now.step !== 'back'
    set({
      step: 'on',
      queue: undefined,
      ...(isFirst && { startedAt: performance.timeOrigin + performance.now() }),
      said: now.said.map((one) => (one.by === 'gap' && one.to === undefined ? { ...one, to: clock() } : one)),
    })
    if (isFirst) from.begin()
    listenFor(from)
  }

  const letGo = () => {
    removeEventListener('pagehide', saveNow)
    document.removeEventListener('visibilitychange', saveNow)
    clearInterval(ears)
    clearTimeout(comingBack)
    voice?.abort()
    voice = undefined
    void line?.close()
    line = undefined
    sound?.close()
    sound = undefined
  }

  /** Its names are known before the line opens, if that's quick. If not, the call doesn't wait for them. */
  async function learn(known: Promise<CallAbout>) {
    const mine = take
    const learned = known.then(
      (about) => mine === take && set({ about }),
      () => {},
    )
    await Promise.race([learned, new Promise((resolve) => setTimeout(resolve, ABOUT_CALL_MS))])
  }

  async function start({ from, deviceId, isWatching, about }: StartCall) {
    letGo()
    const mine = ++take
    tries = 0
    hasHeard = false
    set({ ...NO_CALL, step: 'asking', from, isWatching, id: crypto.randomUUID(), startedAt: performance.timeOrigin + performance.now() })
    addEventListener('pagehide', saveNow)
    document.addEventListener('visibilitychange', saveNow)
    // The line opens behind the browser's own question, so the first words aren't missed.
    const isReady = (about ? learn(about) : Promise.resolve()).then(() => void (mine === take && (line ??= openLine())))
    try {
      const opened = await openSound(from, { deviceId, mac })
      if (mine !== take) return opened.close()
      sound = opened
      // A Mac that won't let us listen never says so. Its sound is over before there was any.
      void opened.ended.then(() => mine === take && sound === opened && void end(from === 'mac' && !hasHeard ? 'refused' : undefined))
      set({ step: now.queue === undefined ? 'opening' : 'queue' })
      await isReady
      if (mine === take) await follow(opened)
    } catch (error) {
      if (mine !== take) return
      take++
      letGo()
      set({ ...NO_CALL, from, isWatching, trouble: error instanceof SoundError ? error.trouble : 'failed' })
    }
  }

  /** `why` when it wasn't them who ended it. */
  async function end(why?: CallTrouble) {
    if (now.step === 'rest' || now.step === 'over') return
    const mine = ++take
    const wasOn = now.step === 'on' || now.step === 'back'
    const seconds = wasOn ? Math.round(clock() / 1_000) : 0
    letGo()
    if (!wasOn || now.said.length === 0) return set({ ...NO_CALL, from: now.from, isWatching: now.isWatching, trouble: why })
    const said = settle(now.said)
    const isShort = wordsOfTheirs(said) < LEAST_FOR_NOTES_WORDS
    set({ step: 'over', seconds, said, film: undefined, signing: undefined, saying: undefined, quiet: undefined, trouble: why, writing: now.isWatching ? undefined : isShort ? 'short' : 'waiting' })
    void save()
    if (now.isWatching) return
    if (!isShort) await write(mine)
    onOver?.()
  }

  async function write(mine = take) {
    set({ writing: 'waiting' })
    try {
      const notes = await writeNotes({ lines: talkOf(now.said), language, isWatched: now.isWatching, base })
      if (mine !== take) return
      set({ notes, writing: undefined })
      void save()
    } catch {
      if (mine === take) set({ writing: 'failed' })
    }
  }

  function sign(isSigned: boolean) {
    set({ isSigned, ...(!isSigned && { signing: undefined }) })
    line?.interpret(isSigned)
  }

  /** Until they've finished their sentence, or have gone on for too long. */
  const theirPause = (stop: AbortSignal) =>
    new Promise<void>((resolve) => {
      const check = () => isTalking(now.said) || done()
      const done = () => {
        clearTimeout(enough)
        listeners.delete(check)
        resolve()
      }
      const enough = setTimeout(done, LET_THEM_FINISH_MS)
      listeners.add(check)
      stop.addEventListener('abort', done, { once: true })
      check()
    })

  const answered = (text: string, how: 'said' | 'copied' | 'sent') => changeSaid([...now.said, { id: crypto.randomUUID(), by: 'you', text, at: clock(), how }])

  return {
    get: () => now,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** For the line that moves when somebody talks. */
    level: () => (now.step === 'on' ? sound?.level() : undefined),
    start,
    end: () => void end(),
    sign,
    hearExample: (isOn: boolean) => sound?.example?.hear(isOn),
    /** An answer signed now goes over the call's own line. */
    lend: (): Line | undefined => (now.step === 'on' ? line?.lend() : undefined),
    /** They took the words to the chat themselves. */
    answered: (text: string) => {
      answered(text, 'copied')
      sound?.example?.goOn()
    },
    /** Speaks an answer aloud, once they've finished their sentence. A microphone is shut meanwhile, or our voice would come back as somebody else's words. False when it was stopped before a word was out. */
    say: async (text: string, voiceOf: Voice, deviceId?: string) => {
      const mine = take
      set({ saying: text })
      const isHeardByUs = now.from === 'mic'
      const { signal } = (voice = new AbortController())
      try {
        const spoken = await sayAloud({ text, voice: voiceOf, base })
        if (signal.aborted) return false
        const url = URL.createObjectURL(spoken)
        const player = new Audio(url)
        if (deviceId && 'setSinkId' in player) await player.setSinkId(deviceId).catch(() => {}) // Then it comes out of the usual speakers.
        await theirPause(signal)
        if (signal.aborted) {
          URL.revokeObjectURL(url)
          return false
        }
        const over = new Promise<void>((resolve, reject) => {
          player.addEventListener('ended', () => resolve())
          player.addEventListener('pause', () => resolve())
          player.addEventListener('error', () => reject(new SigningError('unknown')))
          signal.addEventListener('abort', () => player.pause())
        })
        const hole = isHeardByUs && isTalking(now.said) ? crypto.randomUUID() : undefined
        if (isHeardByUs) line?.listen(false)
        try {
          await player.play()
          // Talking over somebody costs words, and that's shown like any other hole.
          if (hole) changeSaid([...settle(now.said), { id: hole, by: 'gap', at: clock() }])
          answered(text, 'said')
          await over
          if (mine === take) sound?.example?.goOn()
          return true
        } finally {
          URL.revokeObjectURL(url)
          if (isHeardByUs) line?.listen(true)
          if (hole && mine === take) changeSaid(now.said.map((one) => (one.id === hole && one.by === 'gap' ? { ...one, to: clock() } : one)))
        }
      } finally {
        if (mine === take) set({ saying: undefined })
      }
    },
    hush: () => voice?.abort(),
    writeAgain: () => void write(),
    /** The words of a video, kept because they asked. From then on they're saved like a call's. */
    keep: async () => {
      set({ isKept: true })
      await keepCall(kept()).catch(() => set({ isKept: false }))
    },
    /** Back to the start. What was kept stays kept. */
    close: () => {
      take++
      letGo()
      set(NO_CALL)
    },
    /** Opens one from before. */
    open: (call: KeptCall) => {
      take++
      letGo()
      set({ ...NO_CALL, step: 'over', id: call.id, startedAt: call.at, seconds: call.seconds, from: call.from, said: call.said, notes: call.notes, about: call.about, isWatching: call.isWatched, isKept: true, writing: call.notes || call.isWatched ? undefined : wordsOfTheirs(call.said) < LEAST_FOR_NOTES_WORDS ? 'short' : 'failed' })
    },
    clearTrouble: () => set({ trouble: undefined }),
  }
}
