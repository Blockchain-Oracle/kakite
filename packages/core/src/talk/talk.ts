// A talk with somebody who's there. They talk, and it's written down and signed. You sign or type, and a voice says it.
// It has no screen: whoever shows it listens to `now`. The camera isn't here either. Whoever has it hands over what was signed.
import { asFault, Fault } from '../faults.ts'
import { browserEar } from '../hearing/browser.ts'
import { isSafari, type Ear, type EarOptions } from '../hearing/ear.ts'
import { openMic, type Mic } from '../hearing/mic.ts'
import { LEVEL } from '../hearing/numbers.ts'
import { sentencesFrom, withMarks, type Sentence } from '../hearing/sentences.ts'
import type { SoundName } from '../hearing/sounds.ts'
import { askWhich, type Unsure } from '../hearing/sure.ts'
import { baseOf, ENGLISH } from '../languages.ts'
import { getPlace, leavePlace } from '../signing/place.ts'
import { looksEnglish } from '../signing/shorter.ts'
import { newSigner, type Signed, type OpenSigner, type SignServer } from '../signing/signer.ts'
import { partsOf, secondsFor } from '../signing/to-sign.ts'
import type { Signer } from '../ways.ts'
import { MOST_TO_WRITE } from '../writing.ts'
import { TALK, VOICE } from './numbers.ts'
import { ME, newPeople, saidBy, type How, type People, type PeopleOptions, type Person } from './people.ts'
import { isMissed, isMyTurn, meantBy, SAY, steerOf, wantsToSay, withoutOurs } from './steer.ts'
import { newVoice, type Voice } from './voice.ts'

/** A "not" that got lost says the opposite, and a number is money or a time. */
export type Lost = 'not' | 'number'
export type Theirs = {
  by: 'them'; id: string; at: number
  words: string
  /** They're still saying it. */
  isDraft: boolean
  unsure: Unsure[]
  /** What this one speaks, when each of them can speak another one. */
  language?: string | undefined
  /** They spoke another language. This is what's signed. */
  english?: string
  /** It couldn't be put into English. */
  why?: Fault
  /** What may have got lost on the way to English. */
  lost?: Lost
  /** It was written down wrong at first, and signed like that. This is what they said. */
  isPutRight?: boolean
  /** Whoever said it. `someone`: that can't be told. Nothing: not yet, or there's only one of them. */
  voice?: number | 'someone' | undefined
  /** From before they went to another page and came back. Then nobody knows their voice any more. */
  name?: string
  how?: How | undefined
  /** Which of the signer's sentences it is. */
  signed?: { from: number; to: number }
  /** Whoever said it asked for it not to stay. */
  goes?: boolean
  /** It was said while nothing was to be written down. That stays so, also when they switch it off again. */
  isUnkept?: boolean
}
export type Yours = {
  by: 'you'; id: string; at: number
  words: string
  /** What they hear, when that isn't English. */
  theirs?: string
  lost?: Lost
  /** It couldn't be put into their language. So they can only read it, in English. */
  why?: Fault
  is: 'waits' | 'saying' | 'said' | /** The browser wants a press first, or the call can't hear it yet. */ 'press' | /** It waited so long that it may not fit any more, so they're asked about it. */ 'late' | /** Nobody can say it, so they read it. */ 'read'
  /** How many letters of what they hear have been said. */
  upTo: number
  /** It didn't come out of the speaker, as far as the microphone can tell. */
  isUnheard?: boolean
  /** Said for you, before your first words. */
  isHello?: boolean
  /** It told them that the words are kept. */
  tellsKept?: boolean
  /** It was stopped in the middle. */
  isCut?: boolean
  /** The same as in theirs. */
  isUnkept?: boolean
  /** To get in while others talk: the how manieth time it's asked for. */
  loud?: number
}
/** "What did I miss?" `since`: when the first of it was said. */
export type Missed = { since: number } & ({ is: 'reading' } | { is: 'here'; words: string } | { is: 'not'; /** Nothing: there's nothing to tell. */ why?: Fault })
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
  hard?: 'noise' | 'foreign' | /** They all talk at once. */ 'together' | undefined
  /** Everybody whose voice is known, as soon as there are two. */
  people: readonly Person[]
  /** Voices can't be told apart: this device is too slow for it, or something for it couldn't be fetched. */
  cantName?: 'slow' | 'broken' | undefined
  /** Somebody does that right now. */
  sound?: SoundName | undefined
  /** You want to say something, and everybody can see it for a moment. */
  wants?: { words: string; times: number } | undefined
  missed?: Missed | undefined
  /** Seconds that are still to be signed, once that's worth saying. */
  behind: number
  /** They asked not to be written down, so only what's being said right now is here. */
  isForgetting: boolean
  /** Nobody pressed End. It stopped because nobody was there any more. */
  isAlone?: boolean
  signer?: OpenSigner
  /** The only other one who's there, as far as somebody said so. */
  who?: string | undefined
  /** This language comes from the internet first: how much of it is here, from 0 to 1. */
  getting?: number | undefined
}
export type Turned = { words: string; lost?: Lost | undefined }
type Opens = {
  server: SignServer
  ways: () => { signer: Signer; slower: boolean; hello: boolean; /** They keep every talk, so the hello says it. */ keeps?: boolean; /** Yours, as they should hear it. */ name?: string | undefined }
  /** The chosen voice, as a sound. */
  sound: (words: string) => Promise<Blob>
  /** From one language into another. */
  into: (words: string, from: string, to: string) => Promise<Turned>
  /** The same, short and in plain English. */
  short: (words: string) => Promise<string>
  /** What tells voices apart came with the app, so nothing has to be fetched for it. */
  isHere?: boolean
  language?: string
  ear?: (options: EarOptions) => Ear
  /** From before, when they come back to it, and how many had a number then. */
  lines?: readonly Line[]
  numbered?: number
  /** A call in another app: they're heard there, and your voice goes in there. Nobody is in this room, so a quiet one means nothing. */
  call?: { opens: () => Promise<Mic>; voice: Voice; /** They've been told who's talking already, before a pause. */ isGreeted?: boolean }
  /** They're on their own devices, and came through a link. Who's who is known from there, and nobody's voice has to be told apart. Beside `call`. */
  link?: { people: (options: PeopleOptions) => People; /** This one asked for their words not to stay. */ forgets: (line: string) => boolean; isAnybody: () => boolean }
}
export type Talk = ReturnType<typeof newTalk>

const pause = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms) })

export function newTalk({ server, ways, sound, into, short, isHere = false, language: first = ENGLISH, ear: opensEar = browserEar, lines: before = [], numbered = 0, call, link }: Opens) {
  let now: TalkNow = { phase: 'opening', turn: 'listening', lines: before, language: first, behind: 0, isForgetting: false, people: [] }
  const hearing = new Set<() => void>(), voice = call?.voice ?? newVoice({ sound })
  let mic: Mic | undefined, ear: Ear | undefined, stopsWaiting: (() => void) | undefined, beat: ReturnType<typeof setInterval> | undefined, round = 0
  const isOver = () => now.phase === 'over'
  const tell = (change: Partial<TalkNow>) => {
    const next = { ...now, ...change }, turn = turnOf(next)
    if (turn === now.turn && Object.entries(change).every(([name, value]) => now[name as keyof TalkNow] === value)) return
    now = { ...next, turn }
    for (const hear of hearing) hear()
  }

  const people = (link?.people ?? newPeople)({ now: () => now, tell, late: () => ear?.lateMs ?? 0, isHere, mayCut: () => isEnglish(), before: numbered })

  /* ---------- whose turn it is ---------- */

  /** There's a voice, or a draft of theirs. */
  let isTheirVoice = false, hands: 'down' | 'up' | 'read' = 'down', saying: Yours | undefined
  const isSigned = () => { const its = now.signer?.now; return its?.phase === 'coming' || its?.phase === 'signing' || its?.phase === 'waiting' }
  const turnOf = ({ lines }: TalkNow): TalkNow['turn'] => {
    if (saying) return 'saying'
    if (hands !== 'down') return hands === 'up' ? 'you' : 'reading'
    // Several of them can be at it at once.
    if (isTheirVoice || lines.some((one) => one.by === 'them' && one.isDraft)) return 'talking'
    return isSigned() ? 'signing' : 'listening'
  }

  /* ---------- the words ---------- */

  const change = <T extends Line>(id: string, to: Partial<T>) => tell({ lines: now.lines.map((one) => (one.id === id ? { ...one, ...to } : one)) })
  /** What isn't written down goes as soon as the next thing is said. */
  const add = (line: Line) => {
    const isGone = (one: Line) => (one.isUnkept ? one.by === line.by : one.by === 'them' && line.by === 'them' && one.voice === line.voice && Boolean(link?.forgets(one.id)))
    tell({ lines: [...now.lines.filter((one) => !isGone(one)), now.isForgetting ? { ...line, isUnkept: true } : line] })
  }
  const drop = (id: string) => tell({ lines: now.lines.filter((one) => one.id !== id) })
  /** Something happened, so nobody has walked away. */
  let livelyAt = performance.now()
  const lively = () => { livelyAt = performance.now(); if (now.phase === 'asks') tell({ phase: 'going' }) }

  /* ---------- they talk ---------- */

  /** What began while the voice said something can be the voice itself. */
  const mixed = new Map<string, string>()
  let echo: { words: string; until: number } | undefined, wordsAt = performance.now(), loud: { at: number; is: boolean }[] = []
  const isEnglish = (language: string = now.language) => baseOf(language) === ENGLISH

  function openEar() {
    if (!mic || isOver()) return
    ear?.close()
    // Every ear counts from one. Without a name of its own, the first thing it hears would take the place of the first thing the one before heard.
    const { language } = now, name = link ? '' : `${crypto.randomUUID().slice(0, 6)}:`, each = new Map<string | undefined, ReturnType<typeof sentencesFrom>>()
    /** A question begins with other words in another language. */
    const hearsIn = (its: string | undefined) => { const there = each.get(its) ?? sentencesFrom({ language: its ?? language, draft: (id, words) => draft(id, words, its), sentence: (one) => sentence(one, its) }); each.set(its, there); return there }
    try {
      ear = opensEar({
        track: mic.track, language,
        sound: (is) => { if (is) { /* Whoever only reads leaves it for somebody else. */ if (!isOnlyRead) void getPlace(server, ways().signer); if (!saying) lively() } isTheirVoice = is && (!saying || Boolean(call)); tell({}) },
        hears: (heard) => {
          const it = { ...heard, id: name + heard.id }
          lively()
          wordsAt = performance.now()
          if (now.deaf || now.hard === 'noise') tell({ deaf: undefined, hard: undefined })
          if (!mixed.has(it.id) && echo && performance.now() < echo.until) mixed.set(it.id, echo.words)
          const ours = mixed.get(it.id), words = ours ? withoutOurs(it.words, ours) : it.words
          if (it.isFinal) mixed.delete(it.id)
          // Nothing at all: what was there of it was somebody else's.
          if (words.trim() || !it.words) hearsIn(it.language)({ ...it, words })
        },
        lost: (why) => { isTheirVoice = false; endDraft(); tell({ deaf: why, getting: undefined }) },
        back: () => tell({ deaf: undefined }),
        getting: (part) => tell({ getting: part }),
      })
    } catch (error) { tell({ deaf: asFault(error) }) }
  }
  /** Nobody hears the end of it any more. What was heard of it was still said. */
  const endDraft = () => { for (const one of now.lines) if (one.by === 'them' && one.isDraft) sentence({ id: one.id, words: isEnglish(one.language) ? withMarks(one.words) : one.words, unsure: [] }, one.language) }
  function draft(id: string, words: string, language?: string) {
    const its = now.lines.find((one) => one.id === id)
    if (!words) { if (its) drop(id); return }
    if (its) return change<Theirs>(id, { words })
    people.begins(id)
    add({ by: 'them', id, at: Date.now(), words, isDraft: true, unsure: [], ...(language && { language }), ...(link?.forgets(id) && { goes: true }), ...people.of?.(id) })
  }
  function sentence({ id, words, unsure, at, again }: Sentence, language?: string) {
    if (again) return putRight(id, words, again === 'meaning', language)
    const isIn = isEnglish(language)
    if (!link) isTheirVoice = false
    people.said(id, at)
    if (now.lines.some((one) => one.id === id)) change<Theirs>(id, { words, unsure, isDraft: false }); else add({ by: 'them', id, at: Date.now(), words, isDraft: false, unsure, ...(language && { language }), ...(link?.forgets(id) && { goes: true }), ...people.of?.(id) })
    if (isIn && !link) {
      const recent = now.lines.flatMap((one) => (one.by === 'them' && !one.isDraft ? [one.words] : [])).slice(-TALK.foreignIn).join(' ')
      if (now.hard !== 'together') tell({ hard: recent.split(' ').length >= TALK.foreignWords && !looksEnglish(recent) ? 'foreign' : undefined })
    }
    // Nobody signs you your own voice.
    const isMine = people.isMine(id), goOn = () => {
      if (isIn) return sign(id, words)
      void into(words, language ?? now.language, ENGLISH).then(({ words: english, lost }) => { change<Theirs>(id, { english, ...(lost && { lost }) }); sign(id, english) }, (error) => change<Theirs>(id, { why: asFault(error) }))
    }
    if (typeof isMine !== 'boolean') void isMine.then((is) => { if (!is && !isOver()) goOn() }); else if (!isMine) goOn()
  }

  /** It turned out to be something else. A "not" or a number that was wrong is signed once more, the way an interpreter does it: first that it's a correction, and then all of it. */
  function putRight(id: string, words: string, isMeant: boolean, language?: string) {
    const its = now.lines.find((one): one is Theirs => one.by === 'them' && one.id === id), waits = learns?.waits.some((one) => one.id === id)
    if (!its) return
    change<Theirs>(id, { words, unsure: [], ...(isMeant && { isPutRight: true }) })
    // Nobody saw it signed: it's your own voice, or they only read. Or nobody has seen it yet, and then it's only put right.
    if (!waits && (!isMeant || !its.signed)) return
    const goOn = (english: string) => sign(id, waits ? english : `${TALK.correction} ${english}`)
    if (isEnglish(language)) return goOn(words)
    void into(words, language ?? now.language, ENGLISH).then(({ words: english, lost }) => { change<Theirs>(id, { english, ...(lost && { lost }) }); goOn(english) }, (error) => change<Theirs>(id, { why: asFault(error) }))
  }

  /* ---------- it's signed ---------- */

  let failedAt = -Infinity
  /** What they said, signed. It's gone with the talk. */
  const signed: Signed = new Map()
  let isOnlyRead = false
  function sign(id: string, words: string) {
    if (learns) { learns.waits = [...learns.waits.filter((one) => one.id !== id), { id, words }]; return }
    const its = signs(words); if (its) change<Theirs>(id, { signed: its })
  }
  /** Which of the signer's sentences it became. */
  function signs(words: string): { from: number; to: number } | undefined {
    const parts = isOnlyRead ? [] : partsOf(words)
    if (!parts.length || isOver()) return undefined
    let { signer } = now
    const from = signer?.parts.length ?? 0
    if (signer) signer.add(parts)
    else {
      const { signer: who, slower } = ways(), its = newSigner({ line: server, film: (part, gone) => server.film(its.parts[part]!.signs, who, gone), signer: who, parts, slower, staysMs: TALK.placeRestsMs, kept: signed })
      signer = its
      its.listen(moved)
      if (hands === 'up') its.wait()
      tell({ signer })
    }
    if (signer.now.phase === 'words' && performance.now() - failedAt > TALK.signerAgainMs) signer.skipTo(from)
    moved()
    return { from, to: from + parts.length }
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

  let speaking = Promise.resolve(), hasTalked = Boolean(call?.isGreeted), press: PromiseWithResolvers<void> | undefined
  /** Quiet for a moment, or long enough that they'd wait for you. */
  async function theirPause(most: number = TALK.waitsForThemMs) { for (const until = performance.now() + most; now.turn === 'talking' && performance.now() < until;) await pause(LEVEL.lookEveryMs) }

  function say(words: string, more: Partial<Yours> = {}) {
    const line: Yours = { by: 'you', id: crypto.randomUUID(), at: Date.now(), words, is: 'waits', upTo: 0, ...more }
    hasTalked = true
    lively()
    add(line)
    pending.add(line.id)
    speaking = speaking.then(() => sayNow(line)).catch(() => {}).then(() => { pending.delete(line.id) })
  }
  /** Not said yet, taken back before anybody could hear it, and old but wanted all the same. */
  const pending = new Set<string>(), dropped = new Set<string>(), agreed = new Set<string>()
  /** When a call could hear them again. */
  let heardAt = 0
  const isLate = ({ id, at }: Yours) => heardAt - at > TALK.stillFitsMs && !agreed.has(id)
  /** Until somebody presses, or the call hears it. Then it's looked at again from the start. */
  async function waitsFor(id: string, is: 'press' | 'late') { change<Yours>(id, { is, upTo: 0 }); press = Promise.withResolvers(); await press.promise }
  const goOn = () => { press?.resolve(); press = undefined }
  async function sayNow(line: Yours): Promise<void> {
    const { id } = line, { language } = now
    if (dropped.has(id) || isOver()) return
    // A hello is only as good as what comes after it.
    const means = line.isHello ? now.lines.find((one): one is Yours => one.by === 'you' && !one.isHello && one.is !== 'said' && one.is !== 'read') : line
    if (!means) { hasTalked = false; return drop(id) }
    if (isLate(means)) { await waitsFor(means.id, 'late'); return sayNow(line) }
    /** Asked for once more while it waited, it's said the way they'd say it by now. */
    const latest = () => now.lines.find((one): one is Yours => one.by === 'you' && one.id === id) ?? line
    let theirs = line.words
    if (!isEnglish()) {
      try { const { words, lost } = await into(line.words, ENGLISH, language); theirs = words; change<Yours>(id, { theirs, ...(lost && { lost }) }) }
      // English is better than nothing, and it's there to be read.
      catch (error) { return change<Yours>(id, { is: 'read', why: asFault(error) }) }
    }
    if (!(await voice.can(language))) return change<Yours>(id, { is: 'read' })
    await theirPause(line.loud ? TALK.turnWaitsMs : undefined)
    if (isOver() || dropped.has(id)) return
    if (theirs === line.words) theirs = latest().words
    void mic?.openRaw()
    saying = line
    // In a call your own voice never comes back.
    if (!call) people.hush(true)
    tell({})
    const quiet = rawLately(), room = quiet.length ? quiet.reduce((sum, one) => sum + one, 0) / quiet.length : undefined
    let began = 0
    const is = await voice.say(theirs, language, {
      line: id,
      begins: () => { began = performance.now(); if (!call || link) echo = { words: theirs, until: Infinity }; change<Yours>(id, { is: 'saying' }) },
      upTo: (upTo) => change<Yours>(id, { upTo }),
      turned: (its) => change<Yours>(id, { theirs: its.words, ...(its.lost && { lost: its.lost }) }),
    }, latest().loud)
    const long = performance.now() - began, during = rawLately(long).toSorted((a, b) => a - b)
    saying = undefined
    // Their own microphones hear it too, wherever it came out.
    if (!call || link) echo = { words: `${theirs} ${latest().theirs ?? ''}`, until: performance.now() + VOICE.echoMs }
    if (!call) { setTimeout(() => { if (!saying) people.hush(false) }, VOICE.leavesMs) }
    lively()
    // Its loudest moments, held against the room before it.
    const loudest = during[Math.floor(during.length * 0.85)], isUnheard = is === 'said' && long > VOICE.leastMs && room !== undefined && room < VOICE.tooLoudToTell && loudest !== undefined && loudest < room + VOICE.louderBy
    if (is === 'press' && !dropped.has(id)) {
      await waitsFor(id, 'press')
      return sayNow(line)
    }
    if (!dropped.has(id)) change<Yours>(id, { is: is === 'cannot' ? 'read' : 'said', isUnheard })
    // An iPhone goes deaf after it has said something, and wakes up when it's started again.
    if (!call && isSafari()) ear?.again()
    tell({})
  }

  /** In a call they've been talking already, and hear a new voice. */
  function greets() {
    if (hasTalked || (!call && now.lines.length) || !ways().hello) return
    const tellsKept = Boolean(ways().keeps) && !now.isForgetting
    say(tellsKept ? SAY.helloKept : SAY.hello, { isHello: true, tellsKept })
  }
  function tellThem(words: string) {
    const its = words.trim(), last = now.lines.at(-1)
    if (!its || isOver()) return
    if (isMyTurn(its)) return myTurn()
    greets()
    const isRightAfter = last?.by === 'you' && !last.isHello && Date.now() - last.at < TALK.meantWithinMs
    say(steerOf(its) ?? (isRightAfter ? meantBy(last.words, its) : undefined) ?? its)
  }
  /** Somebody here learns a sign. There's one signer, so what the others say meanwhile is signed afterwards. */
  let learns: { by: number; shown?: { words: string; signer: OpenSigner; from: number } | undefined; waits: { id: string; words: string }[] } | undefined
  /** Who tried a sign, and when. What was read comes a while after the hands. */
  const tried: { from: number; to: number; got: (words: string) => void }[] = []
  function beginsLesson() {
    const { signer } = now, at = signer && signer.now.phase !== 'done' && signer.now.phase !== 'words' ? signer.now.at : Infinity
    learns = { by: 0, waits: now.lines.flatMap((one) => (one.by === 'them' && one.signed && one.signed.to > at ? [{ id: one.id, words: one.english ?? one.words }] : [])) }
    signer?.stop()
    return learns
  }
  function endsLesson() {
    const waits = learns?.waits ?? []
    learns = undefined
    now.signer?.slower(ways().slower)
    now.signer?.stop()
    for (const { id, words } of waits) sign(id, words)
  }

  /* ---------- your turn, and what you missed ---------- */

  let wanted = { at: -Infinity, times: 0 }, rests: ReturnType<typeof setTimeout> | undefined
  /** The room hears it, and whoever sees the screen sees it. */
  function myTurn() {
    if (isOver()) return
    const at = performance.now(), times = at - wanted.at < TALK.louderWithinMs ? wanted.times + 1 : 1, its = wantsToSay(ways().name), words = times > 1 ? `Excuse me! ${its.replace(/^Excuse me, i/i, 'I')}` : its
    wanted = { at, times }
    // One that's still waiting to be said isn't said twice, only louder.
    const waits = now.lines.find((one) => one.by === 'you' && one.loud && one.is === 'waits')
    if (waits) change<Yours>(waits.id, { words, loud: times }); else say(words, { loud: times })
    clearTimeout(rests)
    tell({ wants: { words: its, times } })
    rests = setTimeout(() => tell({ wants: undefined }), TALK.wantsMs)
  }
  /** Theirs and yours, from the last minutes, as long as it fits. One line each, so nobody can write a line for somebody else. */
  function lately() {
    const from = Date.now() - TALK.missedMs, all = now.lines.filter((one) => one.at >= from && !one.isUnkept && !(one.by === 'them' ? /* Whoever asked not to be kept isn't summed up either: that goes out to be read. */ one.isDraft || one.goes || link?.forgets(one.id) : one.isHello || one.loud || /* Nobody has heard or read these. */ one.is === 'waits' || one.is === 'late' || one.is === 'press')), its: string[] = []
    let long = 0, since = 0
    for (const one of all.toReversed()) { const line = `${one.by === 'you' ? ways().name ?? ME : saidBy(now, one)?.name ?? 'They'}: ${(one.by === 'them' ? one.english ?? one.words : one.words).replaceAll(/\s+/g, ' ')}`; long += line.length + 1; if (long > MOST_TO_WRITE) break; its.unshift(line); since = one.at }
    return { since: since || Date.now(), words: all.some(({ by }) => by === 'them') ? its.join('\n') : '' }
  }
  /** They look at this now, so what's still to be signed of the talk is left out. Its words are all there. */
  const signsNow = (words: string) => { if (learns) return; const its = signs(words); if (its) now.signer?.skipTo(its.from) }
  let asksFor = 0
  async function missed() {
    const { since, words } = lately(), mine = ++asksFor
    if (!words) return tell({ missed: { since, is: 'not' } })
    tell({ missed: { since, is: 'reading' } })
    try {
      const its = await short(words)
      if (mine !== asksFor || isOver()) return
      tell({ missed: { since, is: 'here', words: its } })
      signsNow(its)
    } catch (error) { if (mine === asksFor && !isOver()) tell({ missed: { since, is: 'not', why: asFault(error) } }) }
  }

  /* ---------- how loud it is ---------- */

  /** The last moments of the microphone with nothing taken out of it. */
  const raw: { at: number; level: number }[] = [], RAW_KEPT = 600
  const rawLately = (ms: number = VOICE.roomMs) => raw.filter(({ at }) => at >= performance.now() - ms).map(({ level }) => level)
  function look() {
    if (link) { if (!link.isAnybody()) livelyAt = performance.now(); return rest(performance.now()) }
    const at = performance.now(), its = mic?.rawLevel()
    if (its !== undefined) { raw.push({ at, level: its }); if (raw.length > RAW_KEPT) raw.shift() }
    // A cup that falls isn't a loud room. Most of the last moments have to be loud, and nothing was understood in them.
    loud.push({ at, is: isTheirVoice || (mic?.level() ?? 0) > TALK.noise })
    if (saying || now.deaf) loud = []
    loud = loud.filter((one) => at - one.at < TALK.hardAfterMs)
    const isFull = loud.length * LEVEL.lookEveryMs > TALK.hardAfterMs * TALK.mostly
    if (isFull && !now.hard && at - wordsAt > TALK.hardAfterMs && loud.filter((one) => one.is).length > loud.length * TALK.mostly) { loud = []; tell({ hard: 'noise' }) }
    rest(at)
  }
  function rest(at: number) {
    if (now.phase === 'going' && at - livelyAt > TALK.asksAfterMs) tell({ phase: 'asks' })
    if (now.phase === 'asks' && at - livelyAt > TALK.asksAfterMs + TALK.stopsAfterMs) end(true)
  }

  /* ---------- from the start to the end ---------- */

  async function open() {
    const mine = ++round
    tell({ phase: 'opening', deaf: undefined })
    livelyAt = performance.now()
    // How loud a call is says nothing, and it has its own end.
    if (!call || link) beat ??= setInterval(look, LEVEL.lookEveryMs)
    try {
      const its = await (call?.opens ?? openMic)()
      if (mine !== round || isOver()) return its.close()
      stopsWaiting?.()
      mic?.close()
      mic = its
      stopsWaiting = its.gone(() => { ear?.close(); ear = undefined; endDraft(); tell({ deaf: new Fault('mic-gone') }) })
      people.hear(its)
      openEar()
    } catch (error) { if (mine === round && !isOver()) tell({ deaf: asFault(error) }) }
    // Without a microphone you can still sign and type, and they can type back.
    if (mine === round && !isOver()) tell({ phase: 'going' })
  }
  /** What was really said or heard, and nobody asked to forget. */
  const stays = (one: Line) => !one.isUnkept && (one.by === 'them' ? !one.goes && !link?.forgets(one.id) : one.is === 'said' || one.is === 'read')
  function end(isAlone = false) {
    if (isOver()) return
    round += 1
    clearInterval(beat)
    clearTimeout(rests)
    asksFor += 1
    people.close()
    stopsWaiting?.()
    ear?.close()
    voice.close()
    saying = undefined
    hands = 'down'
    isTheirVoice = false
    goOn()
    const { signer } = now
    // Whatever was never said is gone, and it says so by not being there. So is what somebody asked not to be kept.
    tell({ phase: 'over', isAlone, behind: 0, deaf: undefined, hard: undefined, sound: undefined, wants: undefined, missed: undefined, ...(now.isForgetting && { people: [] }), lines: now.lines.filter(stays).map((one) => (one.by === 'them' ? { ...one, isDraft: false } : one)) })
    signer?.close(0)
    // One that only rested for the next sentence is free for somebody else now.
    leavePlace()
    signed.clear()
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
    wake() { voice.wake(); if (call) heardAt = Date.now(); goOn() },
    /** The call can't hear it any more, in the middle of a word. It waits, and is said from its beginning. */
    cut: () => voice.stop(),
    /** Nothing more is said: not the rest of this one, and nothing that waits. `isLeft`: it stays there, to be read instead. */
    hush(isLeft = false) {
      for (const id of pending) dropped.add(id)
      if (now.lines.some((one) => one.by === 'you' && one.isHello && one.is !== 'saying' && one.is !== 'said')) hasTalked = false
      tell({ lines: now.lines.flatMap((one): Line[] => {
        if (one.by === 'them' || !dropped.has(one.id)) return [one]
        if (one.is === 'saying') return [{ ...one, is: 'said', isCut: true }]
        return isLeft && !one.isHello ? [{ ...one, is: 'read' }] : []
      }) })
      voice.stop()
      goOn()
    },
    /** About one that waited too long. */
    late(id: string, isWanted: boolean) {
      if (isWanted) { agreed.add(id); change<Yours>(id, { is: 'waits' }) } else { dropped.add(id); drop(id) }
      heardAt = Date.now()
      goOn()
    },
    /** Your hands. While they're up you don't look at anybody who signs to you, so they wait. */
    hands(are: 'down' | 'up' | 'read') {
      if (are === hands || isOver()) return
      hands = are
      if (are !== 'down') lively()
      if (are === 'up') now.signer?.wait(); else if (now.signer?.now.phase === 'waiting') now.signer.goOn()
      tell({})
    },
    /** What you signed or typed. They hear it. */
    tell: tellThem,
    /** One of your phrases, exactly as it is. One that says you're Deaf is a hello by itself, unless they still have to be told that the words are kept. */
    phrase(words: string) { if (isOver()) return; if (ways().keeps || !/\bdeaf\b/i.test(words)) greets(); say(words) },
    /** Exactly this, for a button that says so. */
    say: (words: string) => say(words),
    /** They typed it here themselves. It's theirs, and it's signed like anything they say. */
    typed(words: string, by?: { id: string; language: string }) { const its = words.trim(); if (!its || isOver()) return; lively(); sentence({ id: by?.id ?? crypto.randomUUID(), words: its, unsure: [] }, by?.language) },
    /** One of theirs, signed once more. */
    signAgain(id: string) { const line = now.lines.find((one) => one.id === id); if (line?.by === 'them') sign(id, line.english ?? line.words) },
    /** All they said, from the beginning. It was signed before, so it's still here. */
    allAgain() {
      const from = now.signer?.parts.length
      for (const one of now.lines) if (one.by === 'them' && !one.isDraft) sign(one.id, one.english ?? one.words)
      // Whoever is still in the middle of it begins at the beginning.
      if (from !== undefined) now.signer?.skipTo(from)
    },
    /** They went to another place in it. What was said after that place comes once more, and nobody wants to see the rest of what's being signed. */
    rewinds(ids: readonly string[]) {
      if (isOver()) return
      const gone = new Set(ids)
      endDraft()
      now.signer?.stop()
      tell({ behind: 0, missed: undefined, lines: now.lines.filter((one) => !gone.has(one.id)) })
      // Half a sentence from before mustn't go on in the middle of another one.
      if (mic) openEar()
    },
    /** Somebody here wants to sign something themselves. What comes back ends it. */
    teaches() {
      const mine = learns ?? beginsLesson()
      mine.by += 1
      return () => { mine.by -= 1; queueMicrotask(() => { if (!mine.by && learns === mine) endsLesson() }) }
    },
    /** It's signed to them, and it's no line of the talk. */
    shows(words: string) {
      if (!learns || learns.shown?.words === words) return
      const its = signs(words), { signer } = now
      if (!its || !signer) return
      signer.skipTo(its.from)
      learns.shown = { words, signer, from: its.from }
    },
    /** From its first sign. Played from what's here, so it isn't asked for once more, also when it hasn't come to its end yet. */
    showsAgain(slower = false) {
      const its = learns?.shown
      if (!its) return
      if (slower) its.signer.slower(true)
      if (its.signer.now.phase === 'words') { failedAt = -Infinity; its.signer.tryAgain() } else its.signer.from(its.from)
    },
    showsNothing() { if (!learns) return; learns.shown = undefined; now.signer?.slower(ways().slower); now.signer?.stop() },
    /** While somebody tries a sign, what the camera reads is for this, and nobody hears it. What comes back stops that. */
    tries(got: (words: string) => void) { const its = { from: performance.now(), to: Infinity, got }; tried.push(its); return () => { its.to = performance.now() } },
    get isTrying() { return tried.some(({ to }) => to === Infinity) },
    /** What the camera read, and when it was signed. Somebody's try that comes too late is for nobody: it was never meant for the others. */
    signed(words: string, from = performance.now(), to = from) {
      const its = tried.findLast((one) => one.from <= to && one.to >= from)
      if (!its) return tellThem(words)
      if (its.to === Infinity && words.trim()) its.got(words.trim())
    },
    /** After the signer couldn't come. */
    tryAgain() { failedAt = -Infinity; now.signer?.tryAgain() },
    sayAgain(id: string) { const line = now.lines.find((one) => one.id === id); if (line?.by === 'you') { change<Yours>(id, { isUnheard: false }); say(line.words) } },
    /** "Sorry, was that 15 or 50?" */
    ask(id: string, which: Unsure) { change<Theirs>(id, { unsure: [] }); say(askWhich(which)) },
    /** They know it's that one. */
    sure(id: string) { change<Theirs>(id, { unsure: [] }) },
    closer() { tell({ hard: undefined }); wordsAt = performance.now(); say(SAY.closer) },
    /** It isn't as hard as it looked. */
    fine() { if (now.hard === 'together') people.fine(); tell({ hard: undefined }); wordsAt = performance.now() },
    oneAtATime() { people.fine(); tell({ hard: undefined }); say(SAY.oneAtATime, { loud: 1 }) },
    myTurn,
    /** Signed or typed to Kakite, and not to them. `true`: it was about this talk. */
    asked(words: string) { if (isMyTurn(words)) { myTurn(); return true } if (isMissed(words)) { void missed(); return true } return false },
    missed: () => void missed(),
    /** The last of it the way it was, when nobody can make it short. */
    lastWords() { asksFor += 1; tell({ missed: undefined }); signsNow(now.lines.filter((one): one is Theirs => one.by === 'them' && !one.isDraft).slice(-TALK.lastWords).map((one) => one.english ?? one.words).join(' ')) },
    knowsIt() { asksFor += 1; tell({ missed: undefined }) },
    name: people.name,
    /** Whoever said this asked for it not to be kept. */
    isUnkept: (one: Line) => Boolean(one.isUnkept || (one.by === 'them' && (one.goes || link?.forgets(one.id)))),
    same: people.same,
    was: people.was,
    canFix: people.canFix,
    speaks(language: string) { if (language === now.language) return; endDraft(); tell({ language, hard: undefined, deaf: undefined }); openEar() },
    goOn: lively,
    /** They'd rather read it for now, so nobody signs and no place is taken for it. */
    reads(is: boolean) {
      if (is === isOnlyRead || isOver()) return
      isOnlyRead = is
      const { signer } = now
      if (is) leavePlace()
      if (!is || !signer) return
      signer.close(0)
      signed.clear()
      leavePlace()
      tell({ signer: undefined, behind: 0, lines: now.lines.map((one) => (one.by === 'them' ? { ...one, signed: undefined } : one)) })
    },
    /** There's only one other person, and this is who. */
    isWith(who: string | undefined) { tell({ who }) },
    skip() { const { signer } = now; if (signer) signer.skipTo(signer.parts.length - 1) },
    /** They asked for it: nothing of this talk is left, and nothing more is kept. Switched off again, only what's said from then on is. */
    forget(is: boolean) { if (is) asksFor += 1; tell({ isForgetting: is, ...(is && { lines: now.lines.slice(-1).map((one) => ({ ...one, isUnkept: true })), missed: undefined }) }) },
    otherVoice: voice.anew,
  }
}
