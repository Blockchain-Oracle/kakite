// The page of somebody who opened a link. They need no account, and nothing of it stays on their device. They talk or type, and whoever signs is read out to them here.
import { asFault, Fault } from '../faults.ts'
import { browserEar, browserHears } from '../hearing/browser.ts'
import { isPhone, type Ear } from '../hearing/ear.ts'
import { openMic, type Mic } from '../hearing/mic.ts'
import { LEVEL } from '../hearing/numbers.ts'
import { openHere, type Camera } from '../signing/camera.ts'
import type { IceServers } from '../signing/contract.ts'
import { newVoice } from '../talk/voice.ts'
import { joinWith, type Way } from './join.ts'
import { openTalkLine, type LineIs } from './line.ts'
import { LINK } from './numbers.ts'
import { FromHost, FromOther, type From, type FromGuest, type Is, type Joining, type Shown, type You } from './says.ts'

export type VisitNow = {
  line: LineIs
  /** Nothing, until the line knows them. */
  you?: You | undefined
  lines: readonly Shown[]
  /** What they said, and whoever signs hasn't got it yet. */
  unsent: readonly { id: string; words: string }[]
  turn: Extract<FromHost, { turn: unknown }>
  is: Is
  /** At the same table as whoever signs. */
  isHere: boolean
  hears?: 'own' | 'sent' | 'none' | undefined
  /** Whoever signs reads them. Their sound goes to nobody. */
  isUnheard?: boolean | undefined
  /** Nobody is there to read them, so nobody listens until there is. */
  rests?: boolean
  /** Their microphone goes straight to these, whether whoever signs is there or not. */
  heardBy: readonly string[]
  /** They changed if their words may be kept, and whoever signs doesn't know it yet. */
  isWishing?: boolean
  /** Why they can't be heard. */
  why?: Fault | undefined
  /** Their own picture. And why there's none. */
  mine?: MediaStream | undefined
  noCamera?: Fault | undefined
  /** A request started at the door may still be open when they are let in. */
  cameraPending?: boolean
  streams: ReadonlyMap<From, MediaStream>
  /** The browser wants a press before anything can be heard here. */
  wantsPress: boolean
}
type Opens = {
  code: string
  secret: string
  name: string
  isHere: boolean
  language: string
  /** Of the live line. */ address: () => Promise<string>
}
export type Visit = ReturnType<typeof newVisit>
type Waits = { n: number; says: FromGuest; id: string; words: string }

/** Nobody hears them any more, until they press something. */
const ENDED = new Set<LineIs>(['over', 'elsewhere', 'full', 'no'])
const LOUD = { keptMs: 10_000, /** So much of what was heard lately is the room itself. */ room: 0.2, leastLooks: 5 }

export function newVisit({ code, secret, name, isHere, language, address }: Opens) {
  const visit = crypto.randomUUID(),
    hearing = new Set<() => void>()
  let now: VisitNow = {
    line: 'opening',
    lines: [],
    unsent: [],
    turn: { turn: 'listening', isAway: false, camera: false, isTurned: false },
    is: {
      language,
      can: { hear: browserHears(), both: !isPhone() },
      mic: 'types',
      camera: false,
      signs: false,
      forget: false,
    },
    isHere,
    streams: new Map(),
    heardBy: [],
    wantsPress: false,
  }
  let place = isHere,
    isOver = false,
    greeted: string | undefined,
    met: string | undefined,
    talk: string | undefined,
    /** From before they loaded their page again. They know nothing of it, and it was still said. */ older: readonly Shown[] =
      [],
    waits: Waits[] = [],
    count = 0
  let mic: Mic | undefined,
    ear: Ear | undefined,
    earIs: string | undefined,
    camera: Camera | undefined,
    sends = { sends: false, toHost: false },
    hostWays: IceServers = [],
    meets: readonly string[] = []
  const set = (change: Partial<VisitNow>) => {
    now = { ...now, ...change }
    now.heardBy =
      now.is.mic === 'on' && mic?.track && sends.sends
        ? (now.you?.others ?? []).flatMap(({ id, name: its }) => (ways.has(id) ? [its] : []))
        : []
    // The browser's own sign says that it's on, so it's off when it goes to nobody.
    if (mic?.track) mic.track.enabled = now.is.mic === 'on' && (!now.rests || now.heardBy.length > 0)
    for (const hear of hearing) hear()
  }
  const isIn = () => now.line === 'on' && now.you?.stands === 'in' && now.you.host !== null

  const line = openTalkLine({
    open: async () => ({ address: await address(), comes: { as: 'guest', code, secret, visit, name, isHere: place } }),
    is(state) {
      if (state !== 'on') greeted = undefined
      set({ line: state })
      if (state === 'on' && (now.isWishing || now.is.forget)) line.ask({ forget: now.is.forget })
      if (ENDED.has(state)) stop()
      else rests()
    },
    heard(said) {
      if ('you' in said) return you(said.you)
      if (!('from' in said)) return
      if (said.from !== 'host') {
        const it = FromOther.safeParse(said.says)
        if (it.success) joins(said.from, it.data.join)
        return
      }
      const it = FromHost.safeParse(said.says)
      if (it.success) hears(it.data)
    },
  })
  const say = (what: FromGuest) => isIn() && line.say('host', what)
  const sayIs = (isBack: boolean) => say({ is: now.is, isBack })
  let restsSoon: ReturnType<typeof setTimeout> | undefined
  /** What they're saying still gets to whoever signs. After that, nothing listens to somebody who's talking to nobody. */
  function rests() {
    if (!isIn() && now.you?.stands === 'in') {
      if (!now.rests)
        restsSoon ??= setTimeout(() => {
          restsSoon = undefined
          set({ rests: true })
          listen()
        }, LINK.listensOnMs)
      return
    }
    clearTimeout(restsSoon)
    restsSoon = undefined
    if (now.rests) {
      set({ rests: false })
      listen()
    }
  }

  /** Whoever signs has just come, or we have. They hear who we are, and what they haven't got yet. */
  function you(its: You) {
    const was = now.you?.stands
    place = its.isHere
    set({ you: its, isHere: place, ...(its.forget === now.is.forget && { isWishing: false }) })
    rests()
    for (const id of ways.keys())
      if (id !== 'host' && !its.others.some((one) => one.id === id && one.isThere && one.visit === visits.get(id)))
        part(id)
    if (its.stands !== 'in') {
      greeted = undefined
      part('host')
      if (its.stands === 'no' && was !== 'no') letsGo()
      listen()
    }
    if (!isIn()) {
      greeted = undefined
      return meet()
    }
    if (greeted === its.host) return meet()
    greeted = its.host!
    // Another page of theirs. The way to the one before leads nowhere.
    if (met !== greeted) part('host')
    met = greeted
    sayIs(true)
    for (const one of waits) say(one.says)
    meet()
  }
  const changes = (is: Partial<Is>) => {
    set({ is: { ...now.is, ...is } })
    sayIs(false)
  }

  function hears(it: FromHost) {
    if ('hello' in it) {
      greeted = undefined
      if (now.you) you(now.you)
      return
    }
    if ('got' in it) {
      waits = waits.filter(({ n }) => !it.got.includes(n))
      return set({ unsent: waits.map(({ id, words }) => ({ id, words })) })
    }
    if ('lines' in it) {
      if (it.talk !== talk) {
        talk = it.talk
        older = now.lines.filter(({ isDraft }) => !isDraft)
      }
      const fresh = new Map(it.lines.map((one) => [one.id, one])),
        gone = new Set(it.gone),
        old = new Set(older.map(({ id }) => id))
      const kept = now.lines
          .filter(({ id }) => !old.has(id) && (fresh.has(id) || (!it.isAll && !gone.has(id))))
          .map((one) => fresh.get(one.id) ?? one),
        there = new Set(kept.map(({ id }) => id))
      return set({ lines: [...older, ...kept, ...it.lines.filter(({ id }) => !there.has(id))] })
    }
    if ('turn' in it) return set({ turn: it })
    if ('say' in it) return void speaks(it.say)
    if ('piece' in it) {
      const { id, at, sound } = it.piece
      if (coming?.id !== id) return
      coming.pieces[at] = sound
      coming.look()
      return
    }
    if ('hush' in it) {
      coming = blocked = undefined
      set({ wantsPress: false })
      return voice.stop()
    }
    if ('ear' in it) {
      sends = { sends: it.sends, toHost: it.toHost }
      set({ hears: it.ear, isUnheard: it.isUnheard })
      // Some phones give the microphone to the page or to the browser's own hearing, and never to both.
      if (mic && it.ear === 'sent' && !mic.track) return void openTheMic(true, now.is.mic)
      if (mic && isSentOnly && it.ear === 'own') return void openTheMic(false, now.is.mic)
      listen()
      return share()
    }
    if ('meets' in it) {
      meets = it.meets
      hostWays = it.ways
      return meet()
    }
    if ('speaks' in it) return changes({ language: it.speaks })
    if ('join' in it) return joins('host', it.join)
  }

  /* ---------- they talk ---------- */

  const looks: { at: number; level: number }[] = []
  let told = 0
  /** How much louder than the room it was, since then. A phone that's further away hears both, and makes both louder. */
  function loudSince(from: number) {
    if (looks.length < LOUD.leastLooks) return undefined
    const during = looks
        .filter(({ at }) => at >= from)
        .map(({ level }) => level)
        .toSorted((a, b) => b - a),
      all = looks.map(({ level }) => level).toSorted((a, b) => a - b)
    if (!during.length) return undefined
    const top = during.slice(0, Math.max(1, Math.ceil(during.length / 2)))
    return top.reduce((sum, one) => sum + one, 0) / top.length - all[Math.floor(all.length * LOUD.room)]!
  }
  const beat = setInterval(() => {
    const level = mic?.level()
    if (level === undefined) return
    const at = performance.now()
    looks.push({ at, level })
    while (looks[0] && at - looks[0].at > LOUD.keptMs) looks.shift()
    if (Math.abs(level - told) > LINK.loudBy && looks.length % Math.round(LINK.loudEveryMs / LEVEL.lookEveryMs) === 0) {
      told = level
      say({ loud: Math.round(level * 100) / 100 })
    }
  }, LEVEL.lookEveryMs)

  /** It's kept until whoever signs has it. */
  function keeps(id: string, words: string, says: (n: number) => FromGuest) {
    const n = ++count,
      one: Waits = { n, id, words, says: says(n) }
    waits.push(one)
    set({ unsent: waits.map((its) => ({ id: its.id, words: its.words })) })
    say(one.says)
  }

  const began = new Map<string, number>()
  /** Nobody listens to somebody who isn't in yet, or who switched it off. */
  function listen() {
    const { is, hears: who, you: its } = now,
      wants =
        its?.stands === 'in' && !now.rests && is.mic === 'on' && who === 'own' && mic
          ? `${is.language} ${mic.track?.id ?? ''}`
          : undefined
    if (wants === earIs) return
    ear?.close()
    ear = undefined
    earIs = wants
    began.clear()
    if (!wants) return say({ talks: false })
    const round = crypto.randomUUID().slice(0, 4)
    try {
      ear = browserEar({
        track: mic?.track,
        language: is.language,
        hears: (it) => {
          const id = `${round}.${it.id}`,
            from = began.get(id) ?? performance.now() - ear!.lateMs,
            loud = loudSince(from)
          began.set(id, from)
          if (now.why) set({ why: undefined })
          const heard = {
            id,
            words: it.words,
            isFinal: it.isFinal,
            ...(it.unsure && { unsure: it.unsure.map(({ word, or }) => ({ word, ...(or !== undefined && { or }) })) }),
            ...(it.isUnclear && { isUnclear: true }),
            ...(loud !== undefined && { loud: Math.round(loud * 1_000) / 1_000 }),
          }
          if (it.isFinal) {
            began.delete(id)
            keeps(id, it.words, (n) => ({ heard, n }))
          } else say({ heard })
        },
        sound: (talks) => void say({ talks }),
        lost: (why) => {
          set({ why })
          if (why.code === 'cant-hear' || why.code === 'cant-hear-that')
            changes({ can: { ...now.is.can, hear: false } })
        },
        back: () => set({ why: undefined }),
      })
    } catch (error) {
      set({ why: asFault(error) })
      changes({ can: { ...now.is.can, hear: false } })
    }
  }

  /** Asked for once more, or not wanted any more by the time the browser says yes: then it's let go at once. */
  let micRound = 0,
    cameraRound = 0,
    isSentOnly = false
  async function openTheMic(isSent = false, as: Is['mic'] = 'on') {
    const mine = ++micRound
    mic?.close()
    mic = undefined
    try {
      const its = await openMic(isSent)
      if (mine !== micRound) return its.close()
      mic = its
      isSentOnly = isSent
      mic.gone(() => {
        mic = undefined
        set({ why: new Fault('mic-gone') })
        changes({ mic: 'types' })
        listen()
        share()
      })
      set({ why: undefined })
      // A change of hearing route can outlive a press of Mute.
      changes({
        mic: now.is.mic === 'types' ? as : now.is.mic,
        signs: false,
        ...(!mic.track && { can: { ...now.is.can, both: false } }),
      })
    } catch (error) {
      if (mine !== micRound) return
      set({ why: asFault(error) })
      changes({ mic: 'types' })
    }
    listen()
    share()
  }

  /* ---------- whoever signs is read out ---------- */

  type Coming = { id: string; pieces: string[]; look: () => void }
  type Words = { id: string; words: string; language: string; loud: number; sound: Blob | undefined }
  let coming: Coming | undefined,
    sound: Blob | undefined,
    /** What this device is saying right now. */ going: string | undefined,
    /** The browser wanted a press first. */ blocked: Words | undefined
  /** What was heard here to its end. */
  const said = new Set<string>()
  const voice = newVoice({ sound: async () => sound ?? Promise.reject(new Fault('cant-hear')) })
  const tellVoice = (id: string, is: Extract<FromGuest, { voice: unknown }>['voice']['is'], upTo?: number) =>
    void say({ voice: { id, is, ...(upTo !== undefined && { upTo }) } })
  async function speaks({ id, words, language: its, loud, pieces }: Extract<FromHost, { say: unknown }>['say']) {
    // The line broke in the middle of it, and nobody there knows how it went. Here it went on.
    if (said.has(id)) return tellVoice(id, 'said')
    if (going === id) return tellVoice(id, 'begins')
    const ready = Promise.withResolvers<void>(),
      mine: Coming = {
        id,
        pieces: [],
        look: () => {
          if (Object.keys(mine.pieces).length >= pieces) ready.resolve()
        },
      }
    voice.stop()
    blocked = undefined
    coming = mine
    const late = setTimeout(ready.resolve, LINK.piecesWithinMs)
    mine.look()
    await ready.promise
    clearTimeout(late)
    if (coming !== mine) return coming?.id === id ? undefined : tellVoice(id, 'stopped')
    const isAll = pieces > 0 && Object.keys(mine.pieces).length >= pieces
    await plays({
      id,
      words,
      language: its,
      loud,
      sound: isAll
        ? new Blob([Uint8Array.from(atob(mine.pieces.join('')), (one) => one.charCodeAt(0))], { type: 'audio/mpeg' })
        : undefined,
    })
  }
  async function plays(it: Words) {
    const { id, words, language: its, loud } = it
    sound = it.sound
    if (sound) voice.anew()
    let toldAt = 0
    const is = await voice.say(
      words,
      its,
      {
        begins: () => {
          going = id
          set({ wantsPress: false })
          tellVoice(id, 'begins')
        },
        upTo: (upTo) => {
          const at = performance.now()
          if (at - toldAt < LINK.upToEveryMs) return
          toldAt = at
          tellVoice(id, 'goes on', upTo)
        },
      },
      loud,
    )
    if (going === id) going = undefined
    if (is === 'said') said.add(id)
    if (is === 'press') {
      blocked = it
      set({ wantsPress: true })
    }
    tellVoice(id, is === 'doubt' ? 'cannot' : is)
    // An iPhone goes deaf after it has said something, and wakes up when it's started again.
    if (isPhone()) ear?.again()
  }

  /* ---------- pictures and sound, straight from one to the other ---------- */

  const ways = new Map<From, Way>(),
    visits = new Map<string, string>(),
    early = new Map<string, Joining[]>()
  const put = (id: From, stream: MediaStream | undefined) => {
    const streams = new Map(now.streams)
    if (stream) streams.set(id, stream)
    else streams.delete(id)
    set({ streams })
  }
  function part(id: From) {
    const way = ways.get(id)
    if (!way) return
    ways.delete(id)
    visits.delete(id)
    way.close()
    put(id, undefined)
  }
  const tracksFor = (id: From) => ({
    audio: (id === 'host' ? sends.toHost : sends.sends) ? mic?.track : undefined,
    video: camera?.track,
  })
  const share = () => {
    for (const [id, way] of ways) way.sends(tracksFor(id))
  }
  function join(id: From, begins: boolean) {
    const way = joinWith({
      begins,
      ways: async () => hostWays,
      bitsASecond: LINK.bitsASecond.guest,
      say: (it) => {
        if (isIn()) line.say(id, { join: it })
      },
      changed: (stream) => {
        if (ways.get(id) === way) put(id, stream)
      },
    })
    ways.set(id, way)
    way.sends(tracksFor(id))
    return way
  }
  function joins(id: From, it: Joining) {
    if (id === 'host') return (ways.get('host') ?? join('host', false)).take(it)
    const way = ways.get(id)
    if (way) return way.take(it)
    // It can be here before we know that we'll meet them.
    early.set(id, [...(early.get(id) ?? []), it].slice(-LINK.mostEarly))
  }
  function meet() {
    const { you: its } = now
    if (!its || its.stands !== 'in') {
      for (const id of ways.keys()) part(id)
      return
    }
    for (const id of ways.keys()) if (id !== 'host' && !meets.includes(id)) part(id)
    for (const id of meets) {
      const other = its.others.find((one) => one.id === id && one.isThere)
      if (!other || ways.has(id)) continue
      visits.set(id, other.visit)
      const way = join(id, its.id < id)
      for (const one of early.get(id) ?? []) way.take(one)
      early.delete(id)
    }
    set({})
  }

  /** They talked, before everything here was let go. So the press that brings them back brings that back, too. */
  let hadMic: Is['mic'] = 'types'
  /** Taken out, over, or open somewhere else: nothing listens or watches here any more, also nothing the browser only says yes to later. And nothing is said here any more. */
  function letsGo() {
    if (now.is.mic !== 'types') hadMic = now.is.mic
    micRound += 1
    cameraRound += 1
    coming = blocked = undefined
    ear?.close()
    ear = undefined
    earIs = undefined
    mic?.close()
    mic = undefined
    camera?.close()
    camera = undefined
    voice.close()
    set({
      mine: undefined,
      cameraPending: false,
      wantsPress: false,
      is: { ...now.is, mic: 'types', camera: false, signs: false },
    })
  }
  function stop() {
    letsGo()
    for (const id of ways.keys()) part(id)
  }
  function comesBack() {
    voice.wake()
    if (hadMic !== 'types') void openTheMic(false, hadMic)
    hadMic = 'types'
  }
  async function shows(is: boolean, signs = false) {
    const mine = ++cameraRound
    camera?.close()
    camera = undefined
    set({ cameraPending: is, noCamera: undefined, mine: undefined })
    if (is)
      try {
        const its = await openHere()
        if (mine !== cameraRound) return its.close()
        camera = its
        camera.gone(() => void shows(false))
      } catch (error) {
        if (mine !== cameraRound) return
        set({ noCamera: asFault(error) })
      }
    set({ cameraPending: false, mine: camera && new MediaStream([camera.track]) })
    share()
    changes({ camera: Boolean(camera), signs: signs && Boolean(camera) })
    listen()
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
    /** In a press, so this page may speak from now on. */
    wake() {
      voice.wake()
      const it = blocked
      blocked = undefined
      if (it) void plays(it)
      else if (now.wantsPress) set({ wantsPress: false })
    },
    talks: () => void openTheMic(),
    types() {
      micRound += 1
      changes({ mic: 'types' })
      listen()
      mic?.close()
      mic = undefined
      share()
    },
    /** The microphone stays ours, and gives nothing. */
    mutes(is: boolean) {
      if (now.is.mic === 'types') return
      changes({ mic: is ? 'off' : 'on' })
      listen()
      share()
    },
    type(words: string) {
      const its = words.trim().slice(0, LINK.mostTyped)
      if (its) {
        const id = crypto.randomUUID()
        keeps(id, its, (n) => ({ typed: { id, words: its }, n }))
      }
    },
    camera: (is: boolean) => void shows(is),
    /** They sign too: they're looked at, and nobody has to listen. */
    signs: (is: boolean) => void shows(is, is),
    speaks(its: string) {
      changes({ language: its, can: { ...now.is.can, hear: browserHears() } })
      set({ why: undefined })
      listen()
    },
    /** It's said again until whoever signs knows it. */
    forget(is: boolean) {
      if (is === now.is.forget) return
      set({ isWishing: true })
      line.ask({ forget: is })
      changes({ forget: is })
    },
    isHere(is: boolean) {
      place = is
      line.ask({ isHere: is })
      set({ isHere: is })
    },
    /** They want to go, and only what they asked for keeps this open. Nobody hears or sees them any more. */
    goes() {
      letsGo()
      share()
      sayIs(false)
    },
    staysAfterAll: comesBack,
    asksAgain() {
      comesBack()
      line.ask({ knocks: true })
    },
    again() {
      comesBack()
      line.again()
    },
    level: () => mic?.level(),
    /** `isLeft`: they pressed Leave. Closing the page only means they're away. */
    close(isLeft = false) {
      if (isOver) return
      isOver = true
      if (isLeft) line.ask({ leaves: true })
      clearInterval(beat)
      clearTimeout(restsSoon)
      stop()
      line.close()
      hearing.clear()
    },
  }
}
