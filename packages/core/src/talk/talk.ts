// A talk with somebody who's there. They talk, and it's written down and signed. You sign or type, and a voice says it.
// It has no screen: whoever shows it listens to `now`. The camera isn't here either. Whoever has it hands over what was signed.
import { asFault, Fault } from '../faults.ts'
import { browserEar } from '../hearing/browser.ts'
import { isSafari, type Ear, type EarOptions } from '../hearing/ear.ts'
import { openMic, type Mic } from '../hearing/mic.ts'
import { HEAR, LEVEL } from '../hearing/numbers.ts'
import { asSentence, sentencesFrom, withMarks, type Sentence } from '../hearing/sentences.ts'
import type { SoundName } from '../hearing/sounds.ts'
import { askWhich, type Unsure } from '../hearing/sure.ts'
import { baseOf, ENGLISH } from '../languages.ts'
import { saysOther, sharedOut } from '../signing/compare.ts'
import { getPlace, leavePlace } from '../signing/place.ts'
import { looksEnglish, type Shortened } from '../signing/shorter.ts'
import { newSigner, type Signed, type OpenSigner, type SignServer } from '../signing/signer.ts'
import { partsOf, secondsFor } from '../signing/to-sign.ts'
import type { Signer } from '../ways.ts'
import { MOST_TO_WRITE } from '../writing.ts'
import { TALK, VOICE } from './numbers.ts'
import { CUT, ME, newPeople, saidBy, type How, type People, type PeopleOptions, type Person } from './people.ts'
import { isMissed, isMyTurn, meantBy, SAY, saidUpTo, steerOf, wantsToSay, mayBeOurs, withoutOurs } from './steer.ts'
import { newVoice, type Voice } from './voice.ts'

/** A "not" that got lost says the opposite, and a number is money or a time. */
export type Lost = 'not' | 'number'
export type Theirs = {
  by: 'them'
  id: string
  at: number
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
  /** What may have got lost on the way to English. Then it isn't signed, until they say so. */
  lost?: Lost
  /** They've read it, so nothing is asked about it any more. */
  isLooked?: boolean
  /** They want it signed the way it is, whatever it lost. */
  isSure?: boolean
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
  by: 'you'
  id: string
  at: number
  words: string
  /** What they hear, when that isn't English. */
  theirs?: string
  lost?: Lost
  isLooked?: boolean
  /** It couldn't be put into their language. So they can only read it, in English. */
  why?: Fault
  is:
    | 'waits'
    | 'saying'
    | 'said'
    | /** The browser wants a press first, or the call can't hear it yet. */ 'press'
    | /** It waited so long that it may not fit any more, so they're asked about it. */ 'late'
    | /** It may say something else in their language, so they're asked first. */ 'doubt'
    | /** Nobody can say it, so they read it. */ 'read'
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
export type Missed = { since: number } & (
  | { is: 'reading' }
  | { is: 'here'; words: string; /** There's a "not" in what they said, and none in this. */ lostNot?: boolean }
  | { is: 'not'; /** Nothing: there's nothing to tell. */ why?: Fault }
)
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
  /** What to say if the last thing was meant in the place of the one before. */
  instead?: string | undefined
  /** Seconds that are still to be signed, once that's worth saying. */
  behind: number
  /** What waits is being made short, or why that didn't work. */
  shortens?: 'reading' | Fault | undefined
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
  ways: () => {
    signer: Signer
    slower: boolean
    hello: boolean
    /** They keep every talk, so the hello says it. */ keeps?: boolean
    /** How it was said, and the guess at who's angry. */ says?: { how: boolean; angry: boolean }
    /** Yours, as they should hear it. */ name?: string | undefined
  }
  /** The chosen voice, as a sound. */
  sound: (words: string) => Promise<Blob>
  /** From one language into another. */
  into: (words: string, from: string, to: string) => Promise<Turned>
  /** The same, short and in plain English. */
  short: (words: string) => Promise<Pick<Shortened, 'words' | 'lostNot'>>
  /** What tells voices apart came with the app, so nothing has to be fetched for it. */
  isHere?: boolean
  language?: string
  ear?: (options: EarOptions) => Ear
  /** From before, when they come back to it, and how many had a number then. */
  lines?: readonly Line[]
  numbered?: number
  /** A call in another app: they're heard there, and your voice goes in there. Nobody is in this room, so a quiet one means nothing. */
  call?: {
    opens: () => Promise<Mic>
    voice: Voice
    /** They've been told who's talking already, before a pause. */ isGreeted?: boolean
  }
  /** They're on their own devices, and came through a link. Who's who is known from there, and nobody's voice has to be told apart. Beside `call`. */
  link?: {
    people: (options: PeopleOptions) => People
    /** This one asked for their words not to stay. `name`: said in another window, only that is left of who it was. */ forgets: (
      line: string,
      name?: string,
    ) => boolean
    isAnybody: () => boolean
  }
}
export type Talk = ReturnType<typeof newTalk>

const pause = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

/** What may say the opposite isn't signed, until they say so. That they've read it isn't that. */
const isLost = ({ lost, isSure }: Theirs) => Boolean(lost && !isSure)
const toSign = (one: Theirs) => (isLost(one) ? TALK.notSure : (one.english ?? one.words))
export function newTalk({
  server,
  ways,
  sound,
  into,
  short,
  isHere = false,
  language: first = ENGLISH,
  ear: opensEar = browserEar,
  lines: before = [],
  numbered = 0,
  call,
  link,
}: Opens) {
  let now: TalkNow = {
    phase: 'opening',
    turn: 'listening',
    lines: before,
    language: first,
    behind: 0,
    isForgetting: false,
    people: [],
  }
  const hearing = new Set<() => void>(),
    voice = call?.voice ?? newVoice({ sound })
  let mic: Mic | undefined,
    ear: Ear | undefined,
    stopsWaiting: (() => void) | undefined,
    beat: ReturnType<typeof setInterval> | undefined,
    round = 0
  const isOver = () => now.phase === 'over'
  const tell = (change: Partial<TalkNow>) => {
    const next = { ...now, ...change },
      turn = turnOf(next)
    if (turn === now.turn && Object.entries(change).every(([name, value]) => now[name as keyof TalkNow] === value))
      return
    now = { ...next, turn }
    for (const hear of hearing) hear()
  }

  const people = (link?.people ?? newPeople)({
    now: () => now,
    tell,
    late: () => ear?.lateMs ?? 0,
    isHere,
    mayCut: () => isEnglish(),
    before: numbered,
    says: () => ways().says ?? { how: true, angry: false },
  })

  /* ---------- whose turn it is ---------- */

  /** There's a voice, or a draft of theirs. */
  let isTheirVoice = false,
    hands: 'down' | 'up' | 'read' = 'down',
    saying: Yours | undefined
  const isSigned = () => {
    const its = now.signer?.now
    return its?.phase === 'coming' || its?.phase === 'signing' || its?.phase === 'waiting'
  }
  const turnOf = ({ lines }: TalkNow): TalkNow['turn'] => {
    if (saying) return 'saying'
    if (hands !== 'down') return hands === 'up' ? 'you' : 'reading'
    // Several of them can be at it at once.
    if (isTheirVoice || lines.some((one) => one.by === 'them' && one.isDraft)) return 'talking'
    return isSigned() ? 'signing' : 'listening'
  }

  /* ---------- the words ---------- */

  const change = <T extends Line>(id: string, to: Partial<T>) =>
    tell({ lines: now.lines.map((one) => (one.id === id ? { ...one, ...to } : one)) })
  /** What isn't written down goes as soon as the next thing is said. */
  const add = (line: Line) => {
    // Said in another window, nobody knows any more which of them it was. So it goes with whatever comes next.
    const isGone = (one: Line) =>
      one.isUnkept
        ? one.by === line.by
        : one.by === 'them' &&
          line.by === 'them' &&
          (one.voice === line.voice || one.name !== undefined) &&
          staysHere(one)
    tell({ lines: [...now.lines.filter((one) => !isGone(one)), now.isForgetting ? { ...line, isUnkept: true } : line] })
  }
  const drop = (id: string) => tell({ lines: now.lines.filter((one) => one.id !== id) })
  /** Something happened, so nobody has walked away. */
  let livelyAt = performance.now()
  const lively = () => {
    livelyAt = performance.now()
    if (now.phase === 'asks') tell({ phase: 'going' })
  }

  /* ---------- they talk ---------- */

  /** What began while the voice said something can be the voice itself. */
  const mixed = new Map<string, string>()
  let echo:
      | {
          words: string
          until: number
          /** It has left the room. */ left: number
          /** How loud the room was before it. */ room: number | undefined
        }
      | undefined,
    wordsAt = performance.now(),
    /** When a voice began, and when somebody's words came. */ voiceAt = -Infinity,
    theyAt = -Infinity,
    loud: { at: number; is: boolean }[] = []
  const isEnglish = (language: string = now.language) => baseOf(language) === ENGLISH

  /** Our own voice comes back at once. What begins later, after somebody has made a sound, is them: they often repeat a thing to be sure of it. */
  const isEcho = () => {
    const at = performance.now()
    if (!echo || at >= echo.until) return false
    const { left, room } = echo,
      isSomebody =
        voiceAt >= left ||
        (room !== undefined && raw.some((one) => one.at >= left && one.level > room + VOICE.louderBy))
    return at < left + (ear?.lateMs || HEAR.lateMs) || !isSomebody
  }
  function openEar() {
    if (!mic || isOver()) return
    ear?.close()
    // Every ear counts from one. Without a name of its own, the first thing it hears would take the place of the first thing the one before heard.
    const { language } = now,
      name = link ? '' : `${crypto.randomUUID().slice(0, 6)}:`,
      each = new Map<string | undefined, ReturnType<typeof sentencesFrom>>()
    /** A question begins with other words in another language. */
    const hearsIn = (its: string | undefined) => {
      const there =
        each.get(its) ??
        sentencesFrom({
          language: its ?? language,
          draft: (id, words) => draft(id, words, its),
          sentence: (one) => sentence(one, its),
        })
      each.set(its, there)
      return there
    }
    try {
      ear = opensEar({
        track: mic.track,
        language,
        sound: (is) => {
          if (is) {
            voiceAt = performance.now()
            /* Whoever only reads leaves it for somebody else. */ if (!isOnlyRead) void getPlace(server, ways().signer)
            if (!saying) lively()
          }
          isTheirVoice = is && (!saying || Boolean(call))
          tell({})
        },
        hears: (heard) => {
          const it = { ...heard, id: name + heard.id }
          lively()
          wordsAt = performance.now()
          if (now.deaf || now.hard === 'noise') tell({ deaf: undefined, hard: undefined })
          if (!mixed.has(it.id)) mixed.set(it.id, isEcho() ? echo!.words : '')
          const ours = mixed.get(it.id),
            words = ours ? withoutOurs(it.words, ours, isEnglish(it.language)) : it.words
          if (words.trim()) theyAt = performance.now()
          if (it.isFinal) mixed.delete(it.id)
          // A word or two of ours, and more of it is coming: it's looked at when it's longer.
          if (ours && !it.isFinal && mayBeOurs(words, ours)) return
          const takes = hearsIn(it.language)
          // It was our own voice, or somebody else's sentence. What was there of it already goes.
          if (!words.trim()) takes({ ...it, words: '', isFinal: false })
          if (words.trim() || it.isFinal) takes({ ...it, words })
        },
        lost: (why) => {
          isTheirVoice = false
          endDraft()
          tell({ deaf: why, getting: undefined })
        },
        back: () => tell({ deaf: undefined }),
        getting: (part) => tell({ getting: part }),
      })
    } catch (error) {
      tell({ deaf: asFault(error) })
    }
  }
  /** Nobody hears the end of it any more. What was heard of it was still said. */
  const endDraft = () => {
    for (const one of now.lines)
      if (one.by === 'them' && one.isDraft)
        sentence(
          { id: one.id, words: isEnglish(one.language) ? withMarks(one.words) : one.words, unsure: [] },
          one.language,
        )
  }
  function draft(id: string, words: string, language?: string) {
    const its = now.lines.find((one) => one.id === id)
    if (!words) {
      if (its) drop(id)
      return
    }
    if (its) return change<Theirs>(id, { words })
    people.begins(id)
    add({
      by: 'them',
      id,
      at: Date.now(),
      words,
      isDraft: true,
      unsure: [],
      ...(language && { language }),
      ...(link?.forgets(id) && { goes: true }),
      ...people.of?.(id),
    })
  }
  function sentence({ id, words, unsure, at, again }: Sentence, language?: string) {
    if (again) return putRight(id, words, again === 'meaning', language)
    const isIn = isEnglish(language)
    if (!link) isTheirVoice = false
    people.said(id, at)
    if (now.lines.some((one) => one.id === id)) change<Theirs>(id, { words, unsure, isDraft: false })
    else
      add({
        by: 'them',
        id,
        at: Date.now(),
        words,
        isDraft: false,
        unsure,
        ...(language && { language }),
        ...(link?.forgets(id) && { goes: true }),
        ...people.of?.(id),
      })
    if (isIn && !link) {
      const recent = now.lines
        .flatMap((one) => (one.by === 'them' && !one.isDraft ? [one.words] : []))
        .slice(-TALK.foreignIn)
        .join(' ')
      if (now.hard !== 'together')
        tell({ hard: recent.split(' ').length >= TALK.foreignWords && !looksEnglish(recent) ? 'foreign' : undefined })
    }
    // Nobody signs you your own voice.
    const isMine = people.isMine(id),
      brought = () =>
        brings(
          id,
          piecesOf(id)
            .map((one) => one.words)
            .join(' ') || words,
          language,
        )
    if (typeof isMine !== 'boolean')
      void isMine.then((is) => {
        if (!is && !isOver()) brought()
      })
    else if (!isMine) brought()
  }

  /** All of a sentence, also when it was cut because two of them said it. */
  const piecesOf = (id: string) =>
    now.lines.filter((one): one is Theirs => one.by === 'them' && (one.id === id || one.id.startsWith(`${id}${CUT}`)))
  /** Being put into English right now, and which try of it counts: they may have been heard differently meanwhile. */
  const turning = new Map<string, number>()
  let turns = 0
  /** Signed, once it's in English. `isAgain`: they've seen it signed wrong. */
  function brings(id: string, words: string, language?: string, isAgain = false) {
    const shows = (english: string) => sign(id, isAgain ? `${TALK.correction} ${english}` : english)
    if (isEnglish(language)) return shows(words)
    const mine = ++turns,
      isLast = () => {
        if (turning.get(id) !== mine) return false
        turning.delete(id)
        return true
      }
    turning.set(id, mine)
    void into(words, language ?? now.language, ENGLISH).then(
      ({ words: english, lost }) => {
        if (!isLast()) return
        change<Theirs>(id, { english, lost, isLooked: false, isSure: false })
        shows(lost ? TALK.notSure : english)
      },
      (error) => {
        if (isLast()) change<Theirs>(id, { why: asFault(error) })
      },
    )
  }

  /** Where the signer began with one that was wrong. */
  const wrongAt = new Map<string, number>()
  /** It turned out to be something else. A "not" or a number that was wrong is signed once more, the way an interpreter does it: first that it's a correction, and then all of it. */
  function putRight(id: string, words: string, isMeant: boolean, language?: string) {
    const its = piecesOf(id),
      waits = learns?.waits.some((one) => one.id === id)
    // Two of them said it. Each of them only gets what's theirs of it.
    const some =
      its.length > 1
        ? sharedOut(
            its.map((one) => one.words),
            words,
          ).map(asSentence)
        : [words]
    for (const [i, one] of its.entries())
      if (some[i])
        corrects(one, some[i], its.length > 1 ? saysOther(one.words, some[i], true) : isMeant, language, !waits)
    if (!its[0] || !waits) return
    const seen = its[0].signed,
      isAgain = Boolean(seen && learns && seen.from <= learns.at)
    if (seen && isAgain && isMeant && !wrongAt.has(id)) wrongAt.set(id, seen.from)
    brings(id, words, language, isAgain && isMeant)
  }
  function corrects(
    { id, signed: seen }: Theirs,
    words: string,
    isMeant: boolean,
    language: string | undefined,
    isShown: boolean,
  ) {
    change<Theirs>(id, { words, unsure: [], ...(isMeant && { isPutRight: true }) })
    // Nobody saw it signed: it's your own voice, or they only read. When it's still being put into English, that begins anew.
    if (!isShown || !isMeant || (!seen && !turning.has(id))) return
    if (seen && !wrongAt.has(id)) wrongAt.set(id, seen.from)
    brings(id, words, language, Boolean(seen))
  }
  /** What's signed when it comes later, or once more. */
  const asSigned = (one: Theirs) => {
    const at = wrongAt.get(one.id),
      { signer } = now
    return at !== undefined && signer && at <= signer.now.at ? `${TALK.correction} ${toSign(one)}` : toSign(one)
  }

  /* ---------- it's signed ---------- */

  let failedAt = -Infinity
  /** What they said, signed. It's gone with the talk. */
  const signed: Signed = new Map()
  let isOnlyRead = false,
    /** When the signer is done with this one, it goes on there. */ skips:
      | { signer: OpenSigner; from: number; to: number }
      | undefined
  function sign(id: string, words: string) {
    if (learns) {
      learns.waits = [...learns.waits.filter((one) => one.id !== id), { id, words }]
      return
    }
    const its = signs(words)
    // A piece that was cut off it is signed with it.
    if (its) for (const one of piecesOf(id)) if (one.id === id || !one.signed) change<Theirs>(one.id, { signed: its })
  }
  /** Which of the signer's sentences it became. */
  function signs(words: string): { from: number; to: number } | undefined {
    const parts = isOnlyRead ? [] : partsOf(words)
    if (!parts.length || isOver()) return undefined
    let { signer } = now
    const from = signer?.parts.length ?? 0
    if (signer) signer.add(parts)
    else {
      const { signer: who, slower } = ways(),
        its = newSigner({
          line: server,
          film: (part, gone) => server.film(its.parts[part]!.signs, who, gone),
          signer: who,
          parts,
          slower,
          staysMs: TALK.placeRestsMs,
          kept: signed,
        })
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
    if (skips && (skips.signer !== signer || signer.now.at !== skips.from)) {
      const { to, signer: its } = skips
      skips = undefined
      if (its === signer && signer.now.at < to) return signer.skipTo(to)
    }
    const { phase, at } = signer.now
    if (phase === 'words' && !(performance.now() - failedAt < TALK.signerAgainMs)) failedAt = performance.now()
    const left = phase === 'done' || phase === 'words' ? 0 : secondsFor(signer.parts.slice(skips?.to ?? at + 1))
    const behind = left > TALK.behindS ? left : 0
    tell({ behind, ...(!behind && now.shortens !== 'reading' && { shortens: undefined }) })
  }

  /* ---------- you say something ---------- */

  /** It won't be said. What some of them have heard already stays there. */
  const takesBack = (id: string) => {
    if (wasHeard.has(id))
      tell({ lines: now.lines.map((one) => (one.id === id && one.by === 'you' ? asHeard(one) : one)) })
    else drop(id)
  }
  let speaking = Promise.resolve(),
    hasTalked = Boolean(call?.isGreeted),
    press: PromiseWithResolvers<void> | undefined
  /** Quiet for a moment, or long enough that they'd wait for you. */
  async function theirPause(most: number = TALK.waitsForThemMs) {
    for (const until = performance.now() + most; now.turn === 'talking' && performance.now() < until;)
      await pause(LEVEL.lookEveryMs)
  }

  function say(words: string, more: Partial<Yours> = {}) {
    const line: Yours = { by: 'you', id: crypto.randomUUID(), at: Date.now(), words, is: 'waits', upTo: 0, ...more }
    hasTalked = true
    lively()
    add(line)
    pending.add(line.id)
    speaking = speaking
      .then(() => sayNow(line))
      .catch(() => {})
      .then(() => {
        pending.delete(line.id)
      })
  }
  /** Not said yet, taken back before anybody could hear it, and when an old one was wanted all the same. */
  const pending = new Set<string>(),
    dropped = new Set<string>(),
    agreed = new Map<string, number>(),
    /** Somebody has heard all of it. That stays so, whatever becomes of saying it to the others. */ wasHeard =
      new Set<string>(),
    /** They've read what it is in the other language. */ looked = new Set<string>()
  /** When a call could hear them again. */
  let heardAt = 0
  const isLate = ({ id, at }: Yours) => heardAt - (agreed.get(id) ?? at) > TALK.stillFitsMs
  const asHeard = (one: Yours): Yours => ({ ...one, is: 'said', isCut: false, upTo: (one.theirs ?? one.words).length })
  /** Until somebody presses, or the call hears it. Then it's looked at again from the start. */
  async function waitsFor(id: string, is: 'press' | 'late') {
    change<Yours>(id, { is, upTo: 0 })
    press = Promise.withResolvers()
    await press.promise
  }
  const goOn = () => {
    press?.resolve()
    press = undefined
  }
  async function sayNow(line: Yours): Promise<void> {
    const { id } = line,
      { language } = now
    if (dropped.has(id) || isOver()) return
    // A hello is only as good as what comes after it.
    const means = line.isHello
      ? now.lines.find(
          (one): one is Yours => one.by === 'you' && !one.isHello && one.is !== 'said' && one.is !== 'read',
        )
      : line
    if (!means) {
      hasTalked = false
      return drop(id)
    }
    if (isLate(means)) {
      await waitsFor(means.id, 'late')
      return sayNow(line)
    }
    /** Asked for once more while it waited, it's said the way they'd say it by now. */
    const latest = () => now.lines.find((one): one is Yours => one.by === 'you' && one.id === id) ?? line
    let theirs = line.words
    if (!isEnglish()) {
      try {
        const { words, lost } = await into(line.words, ENGLISH, language)
        theirs = words
        change<Yours>(id, { theirs, ...(lost && { lost }) })
        if (lost && !looked.has(id)) return change<Yours>(id, { is: 'doubt' })
      }
      // English is better than nothing, and it's there to be read.
      catch (error) {
        return change<Yours>(id, { is: 'read', why: asFault(error) })
      }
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
    const quiet = rawLately(),
      room = quiet.length ? quiet.reduce((sum, one) => sum + one, 0) / quiet.length : undefined
    let began = 0
    const is = await voice.say(
      theirs,
      language,
      {
        line: id,
        isSure: looked.has(id),
        begins: () => {
          began = performance.now()
          if (!call || link) echo = { words: theirs, until: Infinity, left: Infinity, room }
          change<Yours>(id, { is: 'saying' })
        },
        upTo: (upTo) => change<Yours>(id, { upTo }),
        turned: (its) => change<Yours>(id, { theirs: its.words, ...(its.lost && { lost: its.lost }) }),
      },
      latest().loud,
    )
    const long = performance.now() - began,
      during = rawLately(long).toSorted((a, b) => a - b)
    saying = undefined
    // Their own microphones hear it too, wherever it came out.
    if (!call || link)
      echo = {
        words: `${theirs} ${latest().theirs ?? ''}`,
        until: performance.now() + VOICE.echoMs,
        left: performance.now() + VOICE.leavesMs,
        room,
      }
    if (!call) {
      setTimeout(() => {
        if (!saying) people.hush(false)
      }, VOICE.leavesMs)
    }
    lively()
    // Its loudest moments, held against the room before it.
    const loudest = during[Math.floor(during.length * 0.85)],
      isUnheard =
        is === 'said' &&
        long > VOICE.leastMs &&
        room !== undefined &&
        room < VOICE.tooLoudToTell &&
        loudest !== undefined &&
        loudest < room + VOICE.louderBy
    if (is === 'press' && !dropped.has(id) && !wasHeard.has(id)) {
      await waitsFor(id, 'press')
      return sayNow(line)
    }
    if (is === 'said') wasHeard.add(id)
    if (wasHeard.has(id))
      tell({
        lines: now.lines.map((one) =>
          one.id === id && one.by === 'you' ? { ...asHeard(one), ...(is === 'said' && { isUnheard }) } : one,
        ),
      })
    else if (!dropped.has(id))
      change<Yours>(id, {
        is: is === 'cannot' ? 'read' : is === 'doubt' ? is : 'said',
        isUnheard,
        ...(is === 'stopped' && { isCut: true }),
      })
    // An iPhone goes deaf after it has said something, and wakes up when it's started again.
    if (!call && isSafari()) ear?.again()
    tell({})
  }

  /** In a call they've been talking already, and hear a new voice. */
  function greets() {
    if (!ways().hello) return
    const tellsKept = Boolean(ways().keeps) && !now.isForgetting
    if (!hasTalked && (call || !now.lines.length))
      return say(tellsKept ? SAY.helloKept : SAY.hello, { isHello: true, tellsKept })
    // They began, so there was no hello. That it's kept, they still have to know.
    if (tellsKept && !link && !knowsKept()) sayKept()
  }
  /** It's been said to them, or it's about to be. */
  const knowsKept = () => now.lines.some((one) => one.by === 'you' && one.tellsKept)
  const sayKept = () => say(SAY.kept, { tellsKept: true })
  let offers: ReturnType<typeof setTimeout> | undefined
  function tellThem(words: string) {
    const its = words.trim(),
      last = now.lines.at(-1)
    if (!its || isOver()) return
    if (isMyTurn(its)) return myTurn()
    greets()
    // They said nothing in between, and it was really said.
    const isRightAfter =
        last?.by === 'you' &&
        !last.isHello &&
        last.is !== 'doubt' &&
        last.is !== 'late' &&
        Date.now() - last.at < TALK.meantWithinMs,
      meant = isRightAfter ? meantBy(last.words, its) : undefined
    say(
      (performance.now() - theyAt < TALK.answersWithinMs ? steerOf(its) : undefined) ??
        (meant?.isSure ? meant.words : undefined) ??
        its,
    )
    clearTimeout(offers)
    tell({ instead: meant && !meant.isSure ? meant.words : undefined })
    if (now.instead) offers = setTimeout(() => tell({ instead: undefined }), TALK.insteadMs)
  }
  /** Somebody here learns a sign. There's one signer, so what the others say meanwhile is signed afterwards. */
  let learns:
    | {
        by: number
        /** What the signer was at when it began. */ at: number
        shown?: { words: string; signer: OpenSigner; from: number } | undefined
        waits: { id: string; words: string }[]
      }
    | undefined
  /** Who tried a sign, and when. What was read comes a while after the hands. */
  const tried: { from: number; to: number; got: (words: string) => void }[] = []
  function beginsLesson() {
    const { signer } = now,
      at = signer && signer.now.phase !== 'done' && signer.now.phase !== 'words' ? signer.now.at : Infinity
    learns = {
      by: 0,
      at,
      waits: now.lines.flatMap((one) =>
        one.by === 'them' && one.signed && one.signed.to > at ? [{ id: one.id, words: asSigned(one) }] : [],
      ),
    }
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

  let wanted = { at: -Infinity, times: 0 },
    rests: ReturnType<typeof setTimeout> | undefined
  /** The room hears it, and whoever sees the screen sees it. */
  function myTurn() {
    if (isOver()) return
    const at = performance.now(),
      times = at - wanted.at < TALK.louderWithinMs ? wanted.times + 1 : 1,
      its = wantsToSay(ways().name),
      words = times > 1 ? `Excuse me! ${its.replace(/^Excuse me, i/i, 'I')}` : its
    wanted = { at, times }
    // One that's still waiting to be said isn't said twice, only louder.
    const waits = now.lines.find((one) => one.by === 'you' && one.loud && one.is === 'waits')
    if (waits) change<Yours>(waits.id, { words, loud: times })
    else say(words, { loud: times })
    clearTimeout(rests)
    tell({ wants: { words: its, times } })
    rests = setTimeout(() => tell({ wants: undefined }), TALK.wantsMs)
  }
  /** One line each, so nobody can write a line for somebody else. */
  const written = (one: Line) =>
    `${one.by === 'you' ? (ways().name ?? ME) : (saidBy(now, one)?.name ?? 'They')}: ${(one.by === 'them' ? (one.english ?? one.words) : one.isCut ? `${saidUpTo(one.theirs ?? one.words, one.upTo)}…` : one.words).replaceAll(/\s+/g, ' ')}`
  /** Whoever asked not to be kept isn't summed up either: that goes out to be read. */
  const staysHere = (one: Theirs) => Boolean(one.goes || one.isUnkept || link?.forgets(one.id, one.name))
  /** Theirs and yours, from the last minutes, as long as it fits. */
  function lately() {
    const from = Date.now() - TALK.missedMs,
      all = now.lines.filter(
        (one) =>
          one.at >= from &&
          !one.isUnkept &&
          !(one.by === 'them'
            ? one.isDraft || staysHere(one)
            : one.isHello ||
              one.loud ||
              /* Nobody has heard or read these. */ one.is === 'waits' ||
              one.is === 'late' ||
              one.is === 'press' ||
              one.is === 'doubt' ||
              (one.isCut && !saidUpTo(one.theirs ?? one.words, one.upTo))),
      ),
      its: string[] = []
    let long = 0,
      since = 0
    for (const one of all.toReversed()) {
      const line = written(one)
      long += line.length + 1
      if (long > MOST_TO_WRITE) break
      its.unshift(line)
      since = one.at
    }
    return { since: since || Date.now(), words: all.some(({ by }) => by === 'them') ? its.join('\n') : '' }
  }
  /** They look at this now, so what's still to be signed of the talk is left out. Its words are all there. */
  const signsNow = (words: string) => {
    if (learns) return
    const its = signs(words)
    if (its) now.signer?.skipTo(its.from)
  }
  /** Something Kakite says itself, when they press for it. What somebody said comes first. */
  const tells = (words: string) => {
    if (!learns) signs(words)
  }
  let asksFor = 0
  async function missed() {
    const { since, words } = lately(),
      mine = ++asksFor
    if (!words) return tell({ missed: { since, is: 'not' } })
    tell({ missed: { since, is: 'reading' } })
    try {
      const { words: its, lostNot } = await short(words)
      if (mine !== asksFor || isOver()) return
      tell({ missed: { since, is: 'here', words: its, ...(lostNot && { lostNot }) } })
      signsNow(its)
    } catch (error) {
      if (mine === asksFor && !isOver()) tell({ missed: { since, is: 'not', why: asFault(error) } })
    }
  }

  /** It's signed as it is. They've seen some of these wrong, and it isn't told as if it had been right all along. */
  const isWhole = (one: Theirs) => staysHere(one) || isLost(one) || asSigned(one) !== toSign(one)
  /** What's still to be signed, made short. What comes meanwhile, and what nobody else may read, is signed whole after it. Its words are all there. */
  const isShortening = () => now.shortens === 'reading'
  async function shorter(): Promise<void> {
    const { signer } = now
    if (!signer || learns || isShortening()) return
    /** What they're in the middle of is signed to its end. One whose first sign hasn't come yet still waits. */
    const isAtIt = () => signer.now.phase === 'signing' || signer.now.phase === 'waiting'
    const waiting = () => {
      const from = signer.now.at + (isAtIt() || signer.now.phase === 'done' ? 1 : 0)
      return now.lines.filter((one): one is Theirs => one.by === 'them' && Boolean(one.signed && one.signed.to > from))
    }
    const those = waiting().filter((one) => !one.isDraft && !isWhole(one)),
      said = new Map(those.map((one) => [one.id, toSign(one)]))
    if (!those.length) return
    tell({ shortens: 'reading' })
    try {
      const { words: its, lostNot } = await short(those.map(written).join('\n')),
        left = waiting()
      // It's over, they skipped it, or all of it has been signed by now.
      if (isOver() || now.signer !== signer || !isShortening() || !left.some(({ id }) => said.has(id))) {
        if (isShortening()) tell({ shortens: undefined })
        return
      }
      // Without its "not" it could say the opposite, and here nobody reads it first.
      if (lostNot) throw new Fault('not-written')
      // One of them was heard differently meanwhile, so this says something they didn't.
      if (left.some((one) => said.has(one.id) && (said.get(one.id) !== toSign(one) || isWhole(one)))) {
        tell({ shortens: undefined })
        return await shorter()
      }
      const brief = signs(its)
      for (const one of left) {
        const again = said.has(one.id) ? brief : signs(asSigned(one))
        if (again) change<Theirs>(one.id, { signed: again })
      }
      if (brief && isAtIt()) skips = { signer, from: signer.now.at, to: brief.from }
      else if (brief) signer.skipTo(brief.from)
      tell({ shortens: undefined })
      moved()
    } catch (error) {
      if (isShortening()) tell({ shortens: asFault(error) })
    }
  }

  /* ---------- how loud it is ---------- */

  /** The last moments of the microphone with nothing taken out of it. */
  const raw: { at: number; level: number }[] = [],
    RAW_KEPT = 600
  const rawLately = (ms: number = VOICE.roomMs) =>
    raw.filter(({ at }) => at >= performance.now() - ms).map(({ level }) => level)
  function look() {
    if (link) {
      if (!link.isAnybody()) livelyAt = performance.now()
      return rest(performance.now())
    }
    const at = performance.now(),
      its = mic?.rawLevel()
    if (its !== undefined) {
      raw.push({ at, level: its })
      if (raw.length > RAW_KEPT) raw.shift()
    }
    // A cup that falls isn't a loud room. Most of the last moments have to be loud, and nothing was understood in them.
    loud.push({ at, is: isTheirVoice || (mic?.level() ?? 0) > TALK.noise })
    if (saying || now.deaf) loud = []
    loud = loud.filter((one) => at - one.at < TALK.hardAfterMs)
    const isFull = loud.length * LEVEL.lookEveryMs > TALK.hardAfterMs * TALK.mostly
    if (
      isFull &&
      !now.hard &&
      at - wordsAt > TALK.hardAfterMs &&
      loud.filter((one) => one.is).length > loud.length * TALK.mostly
    ) {
      loud = []
      tell({ hard: 'noise' })
    }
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
      stopsWaiting = its.gone(() => {
        ear?.close()
        ear = undefined
        endDraft()
        tell({ deaf: new Fault('mic-gone') })
      })
      people.hear(its)
      openEar()
    } catch (error) {
      if (mine === round && !isOver()) tell({ deaf: asFault(error) })
    }
    // Without a microphone you can still sign and type, and they can type back.
    if (mine === round && !isOver()) tell({ phase: 'going' })
  }
  /** What was really said or heard, and nobody asked to forget. */
  const stays = (one: Line) =>
    one.by === 'them' ? !staysHere(one) : !one.isUnkept && (one.is === 'said' || one.is === 'read')
  function end(isAlone = false) {
    if (isOver()) return
    round += 1
    clearInterval(beat)
    clearTimeout(rests)
    clearTimeout(offers)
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
    tell({
      phase: 'over',
      isAlone,
      behind: 0,
      shortens: undefined,
      deaf: undefined,
      hard: undefined,
      sound: undefined,
      wants: undefined,
      missed: undefined,
      ...(now.isForgetting && { people: [] }),
      lines: now.lines
        .map((one): Line =>
          one.by === 'them'
            ? { ...one, isDraft: false }
            : wasHeard.has(one.id)
              ? asHeard(one)
              : one.is === 'saying'
                ? { ...one, is: 'said', isCut: true }
                : one,
        )
        .filter(stays),
      instead: undefined,
    })
    signer?.close(0)
    // One that only rested for the next sentence is free for somebody else now.
    leavePlace()
    signed.clear()
    mic?.close()
  }

  return {
    get now() {
      return now
    },
    listen(hear: () => void) {
      hearing.add(hear)
      return () => {
        hearing.delete(hear)
      }
    },
    open: () => void open(),
    end: () => end(),
    /** 0 to 1. Nothing, as long as nobody can know. */
    level: () => mic?.level(),
    /** The first press on the page: from then on it may speak. */
    wake() {
      voice.wake()
      if (call) heardAt = Date.now()
      goOn()
    },
    /** The call can't hear it any more, in the middle of a word. It waits, and is said from its beginning. */
    cut: () => voice.stop(),
    /** Nothing more is said: not the rest of this one, and nothing that waits. `isLeft`: it stays there, to be read instead. */
    hush(isLeft = false) {
      for (const id of pending) dropped.add(id)
      if (now.lines.some((one) => one.by === 'you' && one.isHello && one.is !== 'saying' && one.is !== 'said'))
        hasTalked = false
      tell({
        lines: now.lines.flatMap((one): Line[] => {
          if (one.by === 'them' || !dropped.has(one.id)) return [one]
          if (wasHeard.has(one.id)) return [asHeard(one)]
          if (one.is === 'saying') return [{ ...one, is: 'said', isCut: true }]
          return isLeft && !one.isHello ? [{ ...one, is: 'read' }] : []
        }),
      })
      voice.stop()
      goOn()
    },
    /** About one that waited too long. */
    late(id: string, isWanted: boolean) {
      if (isWanted) {
        agreed.set(id, Date.now())
        change<Yours>(id, { is: 'waits' })
      } else {
        dropped.add(id)
        takesBack(id)
      }
      heardAt = Date.now()
      goOn()
    },
    /** Your hands. While they're up you don't look at anybody who signs to you, so they wait. */
    hands(are: 'down' | 'up' | 'read') {
      if (are === hands || isOver()) return
      hands = are
      if (are !== 'down') lively()
      if (are === 'up') now.signer?.wait()
      else if (now.signer?.now.phase === 'waiting') now.signer.goOn()
      tell({})
    },
    /** What you signed or typed. They hear it. */
    tell: tellThem,
    /** The others are told that the words are kept, whenever they want them told. */
    sayKept() {
      if (!isOver()) sayKept()
    },
    /** One of your phrases, exactly as it is. One that says you're Deaf is a hello by itself, unless they still have to be told that the words are kept. */
    phrase(words: string) {
      if (isOver()) return
      if (ways().keeps || !/\bdeaf\b/i.test(words)) greets()
      say(words)
    },
    /** Exactly this, for a button that says so. */
    say: (words: string) => say(words),
    /** They typed it here themselves. It's theirs, and it's signed like anything they say. */
    typed(words: string, by?: { id: string; language: string }) {
      const its = words.trim()
      if (!its || isOver()) return
      lively()
      sentence({ id: by?.id ?? crypto.randomUUID(), words: its, unsure: [] }, by?.language)
    },
    /** One of theirs, signed once more. */
    signAgain(id: string) {
      const line = now.lines.find((one) => one.id === id)
      if (line?.by === 'them') {
        change<Theirs>(id, { isLooked: true, isSure: true })
        sign(id, line.english ?? line.words)
      }
    },
    /** They've read what may be wrong in it, and that's enough. */
    looked: (id: string) => change<Line>(id, { isLooked: true }),
    /** "Sorry, could you say that in another way?" */
    otherwise(id: string) {
      change<Theirs>(id, { isLooked: true })
      say(SAY.otherwise)
    },
    /** What it may say wrong in their language: said all the same. */
    sayAnyway(id: string) {
      const line = now.lines.find((one): one is Yours => one.by === 'you' && one.id === id)
      if (!line || isOver()) return
      looked.add(id)
      agreed.set(id, Date.now())
      change<Yours>(id, { is: 'waits', upTo: 0, isLooked: true })
      pending.add(id)
      speaking = speaking
        .then(() => sayNow(line))
        .catch(() => {})
        .then(() => {
          pending.delete(id)
        })
    },
    /** Never said, and it won't be. */
    leaves: (id: string) => takesBack(id),
    /** The last thing they said was meant in the place of the one before. */
    meantThat() {
      const { instead } = now
      tell({ instead: undefined })
      if (instead) say(instead)
    },
    meantBoth: () => tell({ instead: undefined }),
    /** All they said, from the beginning. It was signed before, so it's still here. */
    allAgain() {
      const from = now.signer?.parts.length
      wrongAt.clear()
      for (const one of now.lines) if (one.by === 'them' && !one.isDraft) sign(one.id, toSign(one))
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
      return () => {
        mine.by -= 1
        queueMicrotask(() => {
          if (!mine.by && learns === mine) endsLesson()
        })
      }
    },
    /** It's signed to them, and it's no line of the talk. */
    shows(words: string) {
      if (!learns || learns.shown?.words === words) return
      const its = signs(words),
        { signer } = now
      if (!its || !signer) return
      signer.skipTo(its.from)
      learns.shown = { words, signer, from: its.from }
    },
    /** From its first sign. Played from what's here, so it isn't asked for once more, also when it hasn't come to its end yet. */
    showsAgain(slower = false) {
      const its = learns?.shown
      if (!its) return
      if (slower) its.signer.slower(true)
      if (its.signer.now.phase === 'words') {
        failedAt = -Infinity
        its.signer.tryAgain()
      } else its.signer.from(its.from)
    },
    showsNothing() {
      if (!learns) return
      learns.shown = undefined
      now.signer?.slower(ways().slower)
      now.signer?.stop()
    },
    /** While somebody tries a sign, what the camera reads is for this, and nobody hears it. What comes back stops that. */
    tries(got: (words: string) => void) {
      const its = { from: performance.now(), to: Infinity, got }
      tried.push(its)
      return () => {
        its.to = performance.now()
      }
    },
    get isTrying() {
      return tried.some(({ to }) => to === Infinity)
    },
    /** What the camera read, and when it was signed. Somebody's try that comes too late is for nobody: it was never meant for the others. */
    signed(words: string, from = performance.now(), to = from) {
      const its = tried.findLast((one) => one.from <= to && one.to >= from)
      if (!its) return tellThem(words)
      if (its.to === Infinity && words.trim()) its.got(words.trim())
    },
    /** After the signer couldn't come. */
    tryAgain() {
      failedAt = -Infinity
      now.signer?.tryAgain()
    },
    sayAgain(id: string) {
      const line = now.lines.find((one) => one.id === id)
      if (line?.by === 'you') {
        change<Yours>(id, { isUnheard: false })
        say(line.words)
      }
    },
    /** "Sorry, was that 15 or 50?" */
    ask(id: string, which: Unsure) {
      change<Theirs>(id, { unsure: [] })
      say(askWhich(which))
    },
    /** They know it's that one. */
    sure(id: string) {
      change<Theirs>(id, { unsure: [] })
    },
    closer() {
      tell({ hard: undefined })
      wordsAt = performance.now()
      say(SAY.closer)
    },
    /** It isn't as hard as it looked. */
    fine() {
      if (now.hard === 'together') people.fine()
      tell({ hard: undefined })
      wordsAt = performance.now()
    },
    oneAtATime() {
      people.fine()
      tell({ hard: undefined })
      say(SAY.oneAtATime, { loud: 1 })
    },
    myTurn,
    /** Signed or typed to Kakite, and not to them. `true`: it was about this talk. */
    asked(words: string) {
      if (isMyTurn(words)) {
        myTurn()
        return true
      }
      if (isMissed(words)) {
        void missed()
        return true
      }
      return false
    },
    missed: () => void missed(),
    /** The last of it the way it was, when nobody can make it short. */
    tells,
    lastWords() {
      asksFor += 1
      tell({ missed: undefined })
      signsNow(
        now.lines
          .filter((one): one is Theirs => one.by === 'them' && !one.isDraft)
          .slice(-TALK.lastWords)
          .map(toSign)
          .join(' '),
      )
    },
    knowsIt() {
      asksFor += 1
      tell({ missed: undefined })
    },
    name: people.name,
    /** Whoever said this asked for it not to be kept. */
    isUnkept: (one: Line) => (one.by === 'them' ? staysHere(one) : Boolean(one.isUnkept)),
    same: people.same,
    was: people.was,
    canFix: people.canFix,
    speaks(language: string) {
      if (language === now.language) return
      endDraft()
      tell({ language, hard: undefined, deaf: undefined })
      openEar()
    },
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
      wrongAt.clear()
      leavePlace()
      tell({
        signer: undefined,
        behind: 0,
        lines: now.lines.map((one) => (one.by === 'them' ? { ...one, signed: undefined } : one)),
      })
    },
    /** There's only one other person, and this is who. */
    isWith(who: string | undefined) {
      tell({ who })
    },
    skip() {
      const { signer } = now
      tell({ shortens: undefined })
      if (signer) signer.skipTo(signer.parts.length - 1)
    },
    shorter: () => void shorter(),
    /** They asked for it: nothing of this talk is left, and nothing more is kept. Switched off again, only what's said from then on is. */
    forget(is: boolean) {
      if (is) asksFor += 1
      tell({
        isForgetting: is,
        ...(is && { lines: now.lines.slice(-1).map((one) => ({ ...one, isUnkept: true })), missed: undefined }),
      })
    },
    otherVoice: voice.anew,
  }
}
