// A talk with somebody who's there. They talk, and it's written down and signed. You sign or type, and a voice says it.
// It has no screen: whoever shows it listens to `now`. The camera isn't here either. Whoever has it hands over what was signed.
import { asFault, Fault } from '../faults.ts'
import { browserEar } from '../hearing/browser.ts'
import { isSafari, type Ear, type EarOptions } from '../hearing/ear.ts'
import { openMic, type Mic } from '../hearing/mic.ts'
import { LEVEL } from '../hearing/numbers.ts'
import { sentencesFrom, withMarks, type Sentence } from '../hearing/sentences.ts'
import { askWhich, type Unsure } from '../hearing/sure.ts'
import { baseOf, ENGLISH } from '../languages.ts'
import { getPlace } from '../signing/place.ts'
import { looksEnglish } from '../signing/shorter.ts'
import { newSigner, type OpenSigner, type SignServer } from '../signing/signer.ts'
import { partsOf, secondsFor } from '../signing/to-sign.ts'
import type { Signer } from '../ways.ts'
import { TALK, VOICE } from './numbers.ts'
import { meantBy, SAY, steerOf, withoutOurs } from './steer.ts'
import { canSay, newVoice } from './voice.ts'

/** A "not" that got lost says the opposite, and a number is money or a time. */
export type Lost = 'not' | 'number'
export type Theirs = {
  by: 'them'; id: string; at: number
  words: string
  /** They're still saying it. */
  isDraft: boolean
  unsure: Unsure[]
  /** They spoke another language. This is what's signed. */
  english?: string
  /** It couldn't be put into English. */
  why?: Fault
  /** What may have got lost on the way to English. */
  lost?: Lost
  /** Which of the signer's sentences it is. */
  signed?: { from: number; to: number }
}
export type Yours = {
  by: 'you'; id: string; at: number
  words: string
  /** What they hear, when that isn't English. */
  theirs?: string
  lost?: Lost
  /** It couldn't be put into their language. So they can only read it, in English. */
  why?: Fault
  is: 'waits' | 'saying' | 'said' | /** The browser wants a press first. */ 'press' | /** Nobody can say it, so they read it. */ 'read'
  /** How many letters of what they hear have been said. */
  upTo: number
  /** It didn't come out of the speaker, as far as the microphone can tell. */
  isUnheard?: boolean
  /** Said for you, before your first words. */
  isHello?: boolean
}
export type Line = Theirs | Yours
export type TalkNow = {
  phase: 'opening' | 'going' | /** Nobody has said anything for minutes. */ 'asks' | 'over'
  /** `signing`: what they said is still being signed. */
  turn: 'listening' | 'talking' | 'signing' | 'you' | 'reading' | 'saying'
  lines: readonly Line[]
  /** They speak this. */
  language: string
  /** It can't hear them, and why. */
  deaf?: Fault | undefined
  /** `noise`: something is there, and no words come of it. `foreign`: words came, and they aren't English. */
  hard?: 'noise' | 'foreign' | undefined
  /** Seconds that are still to be signed, once that's worth saying. */
  behind: number
  /** They asked not to be written down, so only what's being said right now is here. */
  isForgetting: boolean
  /** Nobody pressed End. It stopped because nobody was there any more. */
  isAlone?: boolean
  signer?: OpenSigner
}
export type Turned = { words: string; lost?: Lost | undefined }
type Opens = {
  server: SignServer
  ways: () => { signer: Signer; slower: boolean; hello: boolean }
  /** The chosen voice, as a sound. */
  sound: (words: string) => Promise<Blob>
  /** From one language into another. */
  into: (words: string, from: string, to: string) => Promise<Turned>
  language?: string
  ear?: (options: EarOptions) => Ear
  /** From before, when they come back to it. */
  lines?: readonly Line[]
}
export type Talk = ReturnType<typeof newTalk>

const pause = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms) })

export function newTalk({ server, ways, sound, into, language: first = ENGLISH, ear: opensEar = browserEar, lines: before = [] }: Opens) {
  let now: TalkNow = { phase: 'opening', turn: 'listening', lines: before, language: first, behind: 0, isForgetting: false }
  const hearing = new Set<() => void>(), voice = newVoice({ sound })
  let mic: Mic | undefined, ear: Ear | undefined, stopsWaiting: (() => void) | undefined, beat: ReturnType<typeof setInterval> | undefined, round = 0
  const isOver = () => now.phase === 'over'
  const tell = (change: Partial<TalkNow>) => {
    const next = { ...now, ...change }, turn = turnOf(next)
    if (turn === now.turn && Object.entries(change).every(([name, value]) => now[name as keyof TalkNow] === value)) return
    now = { ...next, turn }
    for (const hear of hearing) hear()
  }

  /* ---------- whose turn it is ---------- */

  /** There's a voice, or a draft of theirs. */
  let isTheirVoice = false, hands: 'down' | 'up' | 'read' = 'down', saying: Yours | undefined
  const isSigned = () => { const its = now.signer?.now; return its?.phase === 'coming' || its?.phase === 'signing' || its?.phase === 'waiting' }
  const turnOf = ({ lines }: TalkNow): TalkNow['turn'] => {
    if (saying) return 'saying'
    if (hands !== 'down') return hands === 'up' ? 'you' : 'reading'
    const last = lines.findLast(({ by }) => by === 'them') as Theirs | undefined
    if (last?.isDraft || isTheirVoice) return 'talking'
    return isSigned() ? 'signing' : 'listening'
  }

  /* ---------- the words ---------- */

  const change = <T extends Line>(id: string, to: Partial<T>) => tell({ lines: now.lines.map((one) => (one.id === id ? { ...one, ...to } : one)) })
  /** What isn't written down goes as soon as the next thing is said. */
  const add = (line: Line) => tell({ lines: now.isForgetting ? [...now.lines.filter((one) => one.by !== line.by), line] : [...now.lines, line] })
  const drop = (id: string) => tell({ lines: now.lines.filter((one) => one.id !== id) })
  /** Something happened, so nobody has walked away. */
  let livelyAt = performance.now()
  const lively = () => { livelyAt = performance.now(); if (now.phase === 'asks') tell({ phase: 'going' }) }

  /* ---------- they talk ---------- */

  /** What began while the voice said something can be the voice itself. */
  const mixed = new Map<string, string>()
  let echo: { words: string; until: number } | undefined, wordsAt = performance.now(), loud: { at: number; is: boolean }[] = []
  const isEnglish = () => baseOf(now.language) === ENGLISH

  function openEar() {
    if (!mic || isOver()) return
    ear?.close()
    const { language } = now, hears = sentencesFrom({ language, draft, sentence })
    try {
      ear = opensEar({
        track: mic.track, language,
        sound: (is) => { if (is) { void getPlace(server, ways().signer); if (!saying) lively() } isTheirVoice = is && !saying; tell({}) },
        hears: (it) => {
          lively()
          wordsAt = performance.now()
          if (now.deaf || now.hard === 'noise') tell({ deaf: undefined, hard: undefined })
          if (!mixed.has(it.id) && echo && performance.now() < echo.until) mixed.set(it.id, echo.words)
          const ours = mixed.get(it.id), words = ours ? withoutOurs(it.words, ours) : it.words
          if (it.isFinal) mixed.delete(it.id)
          if (words.trim()) hears({ ...it, words })
        },
        lost: (why) => { isTheirVoice = false; endDraft(); tell({ deaf: why }) },
        back: () => tell({ deaf: undefined }),
      })
    } catch (error) { tell({ deaf: asFault(error) }) }
  }
  /** Nobody hears the end of it any more. What was heard of it was still said. */
  const endDraft = () => { const last = now.lines.findLast(({ by }) => by === 'them') as Theirs | undefined; if (last?.isDraft) sentence({ id: last.id, words: isEnglish() ? withMarks(last.words) : last.words, unsure: [] }) }
  function draft(id: string, words: string) {
    const its = now.lines.find((one) => one.id === id)
    if (!words) { if (its) drop(id); return }
    if (its) change<Theirs>(id, { words }); else add({ by: 'them', id, at: Date.now(), words, isDraft: true, unsure: [] })
  }
  function sentence({ id, words, unsure }: Sentence) {
    isTheirVoice = false
    if (now.lines.some((one) => one.id === id)) change<Theirs>(id, { words, unsure, isDraft: false }); else add({ by: 'them', id, at: Date.now(), words, isDraft: false, unsure })
    if (isEnglish()) {
      tell({ hard: words.split(' ').length > 3 && !looksEnglish(words) ? 'foreign' : undefined })
      return sign(id, words)
    }
    void into(words, now.language, ENGLISH).then(({ words: english, lost }) => { change<Theirs>(id, { english, ...(lost && { lost }) }); sign(id, english) }, (error) => change<Theirs>(id, { why: asFault(error) }))
  }

  /* ---------- it's signed ---------- */

  let failedAt = -Infinity
  function sign(id: string, words: string) {
    const parts = partsOf(words)
    if (!parts.length || isOver()) return
    let { signer } = now
    const from = signer?.parts.length ?? 0
    if (signer) signer.add(parts)
    else {
      const { signer: who, slower } = ways(), its = newSigner({ line: server, film: (part, gone) => server.film(its.parts[part]!.signs, who, gone), signer: who, parts, slower, staysMs: TALK.placeRestsMs })
      signer = its
      its.listen(moved)
      if (hands === 'up') its.wait()
      tell({ signer })
    }
    change<Theirs>(id, { signed: { from, to: from + parts.length } })
    if (signer.now.phase === 'words' && performance.now() - failedAt > TALK.signerAgainMs) signer.skipTo(from)
    moved()
  }
  /** The signer went on, or couldn't. */
  function moved() {
    const { signer } = now
    if (!signer) return
    const { phase, at } = signer.now
    if (phase === 'words' && !(performance.now() - failedAt < TALK.signerAgainMs)) failedAt = performance.now()
    const left = phase === 'done' || phase === 'words' ? 0 : secondsFor(signer.parts.slice(at + 1))
    tell({ behind: left > TALK.behindS ? left : 0 })
  }

  /* ---------- you say something ---------- */

  let speaking = Promise.resolve(), hasTalked = false, press: PromiseWithResolvers<void> | undefined
  /** Quiet for a moment, or long enough that they'd wait for you. */
  async function theirPause() { for (const until = performance.now() + TALK.waitsForThemMs; now.turn === 'talking' && performance.now() < until;) await pause(LEVEL.lookEveryMs) }

  function say(words: string, more: Partial<Yours> = {}) {
    const line: Yours = { by: 'you', id: crypto.randomUUID(), at: Date.now(), words, is: 'waits', upTo: 0, ...more }
    hasTalked = true
    lively()
    add(line)
    speaking = speaking.then(async () => { if (!isOver()) await sayNow(line) }).catch(() => {})
  }
  async function sayNow(line: Yours) {
    const { id } = line, { language } = now
    let theirs = line.words
    if (!isEnglish()) {
      try { const { words, lost } = await into(line.words, ENGLISH, language); theirs = words; change<Yours>(id, { theirs, ...(lost && { lost }) }) }
      // English is better than nothing, and it's there to be read.
      catch (error) { return change<Yours>(id, { is: 'read', why: asFault(error) }) }
    }
    if (!(await canSay(language))) return change<Yours>(id, { is: 'read' })
    await theirPause()
    if (isOver()) return
    void mic?.openRaw()
    saying = line
    tell({})
    const quiet = rawLately(), room = quiet.length ? quiet.reduce((sum, one) => sum + one, 0) / quiet.length : undefined
    let began = 0
    const is = await voice.say(theirs, language, {
      begins: () => { began = performance.now(); echo = { words: theirs, until: Infinity }; change<Yours>(id, { is: 'saying' }) },
      upTo: (upTo) => change<Yours>(id, { upTo }),
    })
    const long = performance.now() - began, during = rawLately(long).toSorted((a, b) => a - b)
    saying = undefined
    echo = { words: theirs, until: performance.now() + VOICE.echoMs }
    lively()
    // Its loudest moments, held against the room before it.
    const loudest = during[Math.floor(during.length * 0.85)], isUnheard = is === 'said' && long > VOICE.leastMs && room !== undefined && room < VOICE.tooLoudToTell && loudest !== undefined && loudest < room + VOICE.louderBy
    if (is === 'press') {
      change<Yours>(id, { is: 'press', upTo: 0 })
      press = Promise.withResolvers()
      await press.promise
      if (!isOver()) return sayNow(line)
    } else change<Yours>(id, { is: is === 'cannot' ? 'read' : 'said', isUnheard })
    // An iPhone goes deaf after it has said something, and wakes up when it's started again.
    if (isSafari()) ear?.again()
    tell({})
  }

  /* ---------- how loud it is ---------- */

  /** The last moments of the microphone with nothing taken out of it. */
  const raw: { at: number; level: number }[] = [], RAW_KEPT = 600
  const rawLately = (ms: number = VOICE.roomMs) => raw.filter(({ at }) => at >= performance.now() - ms).map(({ level }) => level)
  function look() {
    const at = performance.now(), its = mic?.rawLevel()
    if (its !== undefined) { raw.push({ at, level: its }); if (raw.length > RAW_KEPT) raw.shift() }
    // A cup that falls isn't a loud room. Most of the last moments have to be loud, and nothing was understood in them.
    loud.push({ at, is: isTheirVoice || (mic?.level() ?? 0) > TALK.noise })
    if (saying || now.deaf) loud = []
    loud = loud.filter((one) => at - one.at < TALK.hardAfterMs)
    const isFull = loud.length * LEVEL.lookEveryMs > TALK.hardAfterMs * TALK.mostly
    if (isFull && !now.hard && at - wordsAt > TALK.hardAfterMs && loud.filter((one) => one.is).length > loud.length * TALK.mostly) { loud = []; tell({ hard: 'noise' }) }
    if (now.phase === 'going' && at - livelyAt > TALK.asksAfterMs) tell({ phase: 'asks' })
    if (now.phase === 'asks' && at - livelyAt > TALK.asksAfterMs + TALK.stopsAfterMs) end(true)
  }

  /* ---------- from the start to the end ---------- */

  async function open() {
    const mine = ++round
    tell({ phase: 'opening', deaf: undefined })
    livelyAt = performance.now()
    beat ??= setInterval(look, LEVEL.lookEveryMs)
    try {
      const its = await openMic()
      if (mine !== round || isOver()) return its.close()
      stopsWaiting?.()
      mic?.close()
      mic = its
      stopsWaiting = its.gone(() => { ear?.close(); ear = undefined; endDraft(); tell({ deaf: new Fault('mic-gone') }) })
      openEar()
    } catch (error) { if (mine === round && !isOver()) tell({ deaf: asFault(error) }) }
    // Without a microphone you can still sign and type, and they can type back.
    if (mine === round && !isOver()) tell({ phase: 'going' })
  }
  function end(isAlone = false) {
    if (isOver()) return
    round += 1
    clearInterval(beat)
    stopsWaiting?.()
    ear?.close()
    voice.close()
    saying = undefined
    hands = 'down'
    isTheirVoice = false
    press?.resolve()
    const { signer } = now
    // Whatever was never said is gone, and it says so by not being there.
    tell({ phase: 'over', isAlone, behind: 0, deaf: undefined, hard: undefined, lines: now.lines.filter((one) => one.by === 'them' || one.is === 'said' || one.is === 'read').map((one) => (one.by === 'them' ? { ...one, isDraft: false } : one)) })
    signer?.close(0)
    mic?.close()
  }

  return {
    get now() { return now },
    listen(hear: () => void) { hearing.add(hear); return () => { hearing.delete(hear) } },
    open: () => void open(),
    end: () => end(),
    /** 0 to 1. Nothing, as long as nobody can know. */
    level: () => mic?.level(),
    /** The first press on the page: from then on it may speak. */
    wake() { voice.wake(); if (press) { const its = press; press = undefined; its.resolve() } },
    /** Your hands. While they're up you don't look at anybody who signs to you, so they wait. */
    hands(are: 'down' | 'up' | 'read') {
      if (are === hands || isOver()) return
      hands = are
      if (are !== 'down') lively()
      if (are === 'up') now.signer?.wait(); else if (now.signer?.now.phase === 'waiting') now.signer.goOn()
      tell({})
    },
    /** What you signed or typed. They hear it. */
    tell(words: string) {
      const its = words.trim(), last = now.lines.at(-1)
      if (!its || isOver()) return
      if (!hasTalked && !now.lines.length && ways().hello) say(SAY.hello, { isHello: true })
      const isRightAfter = last?.by === 'you' && !last.isHello && Date.now() - last.at < TALK.meantWithinMs
      say(steerOf(its) ?? (isRightAfter ? meantBy(last.words, its) : undefined) ?? its)
    },
    /** Exactly this, for a button that says so. */
    say: (words: string) => say(words),
    /** They typed it here themselves. It's theirs, and it's signed like anything they say. */
    typed(words: string) { const its = words.trim(); if (!its || isOver()) return; lively(); sentence({ id: crypto.randomUUID(), words: its, unsure: [] }) },
    /** One of theirs, signed once more. */
    signAgain(id: string) { const line = now.lines.find((one) => one.id === id); if (line?.by === 'them') sign(id, line.english ?? line.words) },
    /** After the signer couldn't come. */
    tryAgain() { failedAt = -Infinity; now.signer?.tryAgain() },
    sayAgain(id: string) { const line = now.lines.find((one) => one.id === id); if (line?.by === 'you') { change<Yours>(id, { isUnheard: false }); say(line.words) } },
    /** "Sorry, was that 15 or 50?" */
    ask(id: string, which: Unsure) { change<Theirs>(id, { unsure: [] }); say(askWhich(which)) },
    /** They know it's that one. */
    sure(id: string) { change<Theirs>(id, { unsure: [] }) },
    closer() { tell({ hard: undefined }); wordsAt = performance.now(); say(SAY.closer) },
    /** It isn't as hard as it looked. */
    fine() { tell({ hard: undefined }); wordsAt = performance.now() },
    speaks(language: string) { if (language === now.language) return; endDraft(); tell({ language, hard: undefined, deaf: undefined }); openEar() },
    goOn: lively,
    skip() { const { signer } = now; if (signer) signer.skipTo(signer.parts.length - 1) },
    /** They asked for it: nothing of this talk is left, and nothing more is kept. */
    forget(is: boolean) { tell({ isForgetting: is, ...(is && { lines: now.lines.slice(-1) }) }) },
    otherVoice: voice.anew,
  }
}
