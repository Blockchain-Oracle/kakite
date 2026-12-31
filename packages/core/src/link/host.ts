// The talk by link, on the page of whoever signs. Everybody's words come together here, and from here they go to everybody.
// It's what a talk needs instead of a microphone and a speaker: who's there, what they say, and a voice that comes out where they are.
import type { Fault } from '../faults.ts'
import type { Ear, EarOptions } from '../hearing/ear.ts'
import type { Mic } from '../hearing/mic.ts'
import { baseOf, ENGLISH } from '../languages.ts'
import type { IceServers } from '../signing/contract.ts'
import type { People, Person } from '../talk/people.ts'
import type { Talk, TalkNow, Turned } from '../talk/talk.ts'
import { newVoice, theChosen, type SayNews, type Sound, type Spoken, type Voice } from '../talk/voice.ts'
import { joinWith, type Tracks, type Way } from './join.ts'
import { openTalkLine, type LineIs } from './line.ts'
import { PEOPLE } from '../talk/numbers.ts'
import { LINK, ROOM } from './numbers.ts'
import { FromGuest, type FarHearing, type FromHost, type Guest, type Is, type Shown, type VoiceNews } from './says.ts'
import { onlyOnce } from './twins.ts'

export type Hears = 'own' | 'sent' | 'none'
export type GuestNow = Guest & {
  /** Their number in this talk, and their colour. Nothing before they came in. */
  n?: number
  is?: Is | undefined
  /** Who writes down what they say. Nobody: they type. */
  hears?: Hears | undefined
  why?: Fault | undefined
  /** Their picture and their sound, once they're here. */
  stream?: MediaStream | undefined
}
export type LinkNow = { line: LineIs; why?: Fault | undefined; guests: readonly GuestNow[] }
type Opens = {
  code: string
  /** The address of the live line, and a pass for it. */
  way: () => Promise<{ address: string; pass: string }>
  ways: () => Promise<IceServers>
  into: (words: string, from: string, to: string) => Promise<Turned>
  sound: Sound
  /** Writes down the sound of somebody whose own browser can't. How many of them at once. */
  farEar?: { opens: (options: EarOptions) => Ear; most: number } | undefined
  /** Who asked not to be kept, in another window. Only their names are left. */
  refused?: readonly string[] | undefined
}
export type Link = ReturnType<typeof newLink>

type Mine = {
  n: number
  id: string
  name: string
  /** From when to when they were in. */ inside: { from: number; to?: number }[]
  /** They know nothing of it any more, so they get all of it. */
  isNew: boolean
  /** What they had when they went or were taken out. Nothing, for one that nobody had finished. */
  had: Map<string, Shown | undefined>
  /** Sent out again after they were in. */
  isOut?: boolean
  sent: Map<string, string>
  told: Map<string, string>
  seen: Set<string>
  way?: Way | undefined
  ear?: Ear | undefined
  earFor?: string | undefined
  /** How many ears they've had. */ ears: number
  loud: number
  talks: boolean
}
const isOn = (one: Guest) => one.stands === 'in' && one.isThere
const nameOf = (words: string, language: string) => `${baseOf(language)} ${words}`
/** Their sound can go to others. Some phones give it to the page or to the browser's own hearing, and never to both. */
const canSend = ({ mic, signs, can }: Is, hears: Hears | undefined) =>
  mic === 'on' && !signs && (can.both || !can.hear || hears === 'sent')
const isEnglish = (language: string) => baseOf(language) === ENGLISH
const asLetters = (bytes: Uint8Array) => {
  let all = ''
  for (let at = 0; at < bytes.length; at += 8_192) all += String.fromCharCode(...bytes.subarray(at, at + 8_192))
  return btoa(all)
}
/** Whose line it is stands in its name: "3:…". */
const numberIn = (line: string) => Number(line.split(':', 1)[0])

export function newLink({ code, way, ways, into, sound, farEar, refused: refusedBefore = [] }: Opens) {
  const talkId = crypto.randomUUID(),
    visit = crypto.randomUUID(),
    hearing = new Set<() => void>(),
    those = new Map<string, Mine>()
  let now: LinkNow = { line: 'opening', guests: [] },
    room: readonly Guest[] = [],
    about = new Map<string, Is>(),
    more = new Map<string, Pick<GuestNow, 'hears' | 'why' | 'stream'>>(),
    count = 0,
    isOver = false
  let talk: Talk | undefined,
    stopsTalk: (() => void) | undefined,
    picture: MediaStreamTrack | undefined,
    isTurned = false,
    isAway = false
  /** They've come in, and said what they can. */
  const inside = () => room.filter((one) => isOn(one) && about.has(one.id))
  const show = () => {
    now = {
      ...now,
      guests: room.map((one) => ({
        ...one,
        ...(those.has(one.id) && { n: those.get(one.id)!.n }),
        is: about.get(one.id),
        ...more.get(one.id),
      })),
    }
    for (const hear of hearing) hear()
  }
  const know = (id: string, change: Pick<GuestNow, 'hears' | 'why' | 'stream'>) => {
    more.set(id, { ...more.get(id), ...change })
    show()
  }

  const line = openTalkLine({
    open: async () => {
      const { address, pass } = await way()
      return {
        address,
        comes: {
          as: 'host',
          code,
          pass,
          visit,
          has: [...those.values()]
            .filter(({ isOut }) => !isOut)
            .slice(-ROOM.knows)
            .map(({ id, name }) => ({ id, name })),
        },
      }
    },
    is(state, why) {
      now = { ...now, line: state, why }
      // Nobody knows which of it still came through.
      if (state === 'on') {
        asked.clear()
        answered.clear()
        for (const one of those.values()) forgets(one)
        line.say('all', { hello: true })
      }
      show()
    },
    heard(said) {
      if ('guests' in said) guests(said.guests, said.wishes)
      else if ('from' in said) {
        const it = FromGuest.safeParse(said.says)
        if (it.success) takes(said.from, it.data)
      }
    },
  })
  const say = (id: string, what: FromHost) => line.say(id, what)
  /** Everybody who ever asked for their words not to stay, by their number, and if they still want that. It's still so when they've left. */
  const unkept = new Map<number, boolean>(),
    /** That we know it. */ answered = new Map<string, boolean>()
  const refused = () => [
    ...new Set([...refusedBefore, ...[...those.values()].filter(({ n }) => unkept.get(n)).map(({ name }) => name)]),
  ]
  /** The same thing isn't said twice. */
  const once = (one: Mine, name: string, what: FromHost) => {
    const words = JSON.stringify(what)
    if (one.told.get(name) === words) return
    if (say(one.id, what)) one.told.set(name, words)
  }
  const forgets = (one: Mine) => {
    one.isNew = true
    one.sent.clear()
    one.told.clear()
  }

  /* ---------- who's here ---------- */

  /** What they pressed for whoever is at the door. A press that was lost on its way would leave somebody standing there, so it's said again after each break, until it's so. */
  const decided = new Map<string, 'in' | 'no'>(),
    asked = new Set<string>()
  function decides() {
    for (const [id, to] of decided) {
      const one = room.find((guest) => guest.id === id)
      if (one?.stands === to) decided.delete(id)
      else if (one && !asked.has(id) && line.ask({ let: id, to })) asked.add(id)
    }
  }
  let putPeople: ((change: Partial<TalkNow>) => void) | undefined,
    people: readonly Person[] = []
  function names() {
    people = [...those.values()].map(({ n, name }) => ({ id: n, n, name }))
    putPeople?.({ people: people.length > 1 ? people : [], who: people.length === 1 ? people[0]!.name : undefined })
  }
  function guests(next: readonly Guest[], wishes: readonly { id: string; forget: boolean }[]) {
    const was = new Map(room.map((one) => [one.id, one]))
    room = next
    let isAnybodyNew = false
    for (const guest of next) {
      const { id, name, stands } = guest,
        earlier = was.get(id)
      let one = those.get(id)
      if (stands === 'in' && !one) {
        one = {
          n: ++count,
          id,
          name,
          inside: [],
          isNew: true,
          sent: new Map(),
          told: new Map(),
          seen: new Set(),
          had: new Map(),
          ears: 0,
          loud: 0,
          talks: false,
        }
        those.set(id, one)
      }
      if (!one) continue
      // Their new name counts once they were let in with it. And whoever was sent out doesn't come back in by themselves.
      if (stands === 'in') {
        one.name = name
        if (one.inside.at(-1)?.to !== undefined || !one.inside.length) one.inside.push({ from: Date.now() })
      } else goesOut(one)
      if (stands !== 'door') one.isOut = stands === 'no'
      const isNewPage = earlier?.visit !== undefined && earlier.visit !== guest.visit
      if (!isOn(guest) || isNewPage) leaves(one, isNewPage)
      if (isOn(guest) && !(earlier && isOn(earlier))) isAnybodyNew = true
    }
    for (const { id, forget } of wishes) {
      const one = those.get(id)
      if (one && (forget || unkept.has(one.n))) unkept.set(one.n, forget)
      if (answered.get(id) !== forget && line.ask({ knows: id, forget })) answered.set(id, forget)
    }
    for (const id of was.keys())
      if (!next.some((one) => one.id === id)) {
        const one = those.get(id)
        if (one) {
          goesOut(one)
          leaves(one, true)
        }
      }
    decides()
    names()
    plan()
    show()
    // What waited for somebody to hear it can be said now.
    if (isAnybodyNew) talk?.wake()
  }
  /** They left, or were taken out. What's said from now on isn't for them, also when they come back. A line that dropped isn't that. */
  function goesOut(one: Mine) {
    const last = one.inside.at(-1)
    if (!last || last.to !== undefined) return
    // Somebody else's sentence goes on after they've gone, and can still be put right. They keep what they had of it.
    for (const { waits: _, ...its } of linesFor(one))
      if (its.by !== one.id) one.had.set(its.id, its.isDraft ? undefined : its)
    last.to = Date.now()
  }
  const wasIn = (one: Mine, at: number) => one.inside.some(({ from, to = Infinity }) => at >= from && at < to)
  /** They're gone, for now or for good. What was heard of them stays. */
  function leaves(one: Mine, isForGood: boolean) {
    twins.gone(one.id)
    for (const [id, words] of drafts)
      if (numberIn(id) === one.n) {
        drafts.delete(id)
        give?.({ ...words, isFinal: true })
      }
    one.way?.close()
    one.ear?.close()
    one.way = one.ear = one.earFor = undefined
    one.loud = 0
    one.talks = false
    voices.gone(one.id)
    more.delete(one.id)
    forgets(one)
    if (isForGood) {
      about.delete(one.id)
      one.seen.clear()
    }
    sounds()
  }

  /* ---------- who hears whom ---------- */

  /** Only of somebody who's inside. */
  const isOf = (one: Guest) => about.get(one.id)!
  /** Looked at again whenever somebody comes, goes or changes something. */
  function plan() {
    const all = inside(),
      far = all.filter((one) => !one.isHere),
      here = all.filter((one) => one.isHere),
      faces = far.slice(0, LINK.mostFaces - 1)
    const who = new Map<string, Hears>()
    /** Somebody who listens, and isn't in the same room. */
    const isHeard = (one: Guest) =>
      all.some((other) => other !== one && !(one.isHere && other.isHere) && !isOf(other).signs)
    let ears = 0
    const isRoom = (one: Guest) => Boolean(farEar && more.get(one.id)?.why === undefined && ears < farEar.most)
    for (const one of all) {
      const { mic, can, signs } = isOf(one)
      who.set(one.id, mic === 'types' || signs ? 'none' : can.hear ? 'own' : isRoom(one) ? (ears++, 'sent') : 'none')
    }
    // A phone that can't do both sends its sound, or the others would never hear them. Whoever can't be written down otherwise comes first.
    for (const one of all)
      if (who.get(one.id) === 'own' && !isOf(one).can.both && isHeard(one) && isRoom(one)) {
        ears += 1
        who.set(one.id, 'sent')
      }
    const sends = (one: Guest) => canSend(isOf(one), who.get(one.id))
    // Two phones on one table would send the same room twice.
    const table = faces.length ? here.find(sends) : undefined,
      sending = [...faces, ...(table ? [table] : [])]
    for (const one of all) {
      const mine = those.get(one.id)!,
        isFace = faces.includes(one),
        isSent = who.get(one.id) === 'sent',
        meets = isFace ? sending.filter((other) => other !== one) : one === table ? faces : []
      once(mine, 'ear', {
        ear: who.get(one.id)!,
        sends: meets.length > 0 && sends(one),
        toHost: isSent || (isFace && here.length > 0 && sends(one)),
        isUnheard: isHeard(one) && !one.isHere && who.get(one.id) !== 'none' && !(meets.length > 0 && sends(one)),
      })
      void meet(
        mine,
        meets.map(({ id }) => id),
      )
      if (more.get(one.id)?.hears !== who.get(one.id)) more.set(one.id, { ...more.get(one.id), hears: who.get(one.id) })
      if ((isFace || isSent) && !mine.way) {
        mine.way = joinWith({
          begins: true,
          ways: freshWays,
          say: (join) => say(one.id, { join }),
          bitsASecond: LINK.bitsASecond.host,
          changed: (stream) => {
            know(one.id, { stream })
            listens(mine)
          },
        })
        mine.way.sends(tracks())
      }
      if (!isFace && !isSent && mine.way) {
        mine.way.close()
        mine.way = undefined
      }
      listens(mine)
      if (mine.isNew) {
        mine.isNew = false
        tellTurn(mine)
        tellLines(mine)
      }
    }
  }
  let known: { at: number; ways: Promise<IceServers> } | undefined
  const freshWays = () => {
    if (!known || Date.now() - known.at > LINK.waysAreFreshMs) {
      known = { at: Date.now(), ways: ways() }
      known.ways.catch(() => {
        known = undefined
      })
    }
    return known.ways
  }
  /** Straight to each other, too. They get the way from here, because only whoever signs is somebody we know. */
  async function meet(one: Mine, meets: string[]) {
    const name = meets.join(' '),
      before = one.told.get('meets')
    if ((before ?? '') === name) return
    one.told.set('meets', name)
    const its = await freshWays().catch(() => [])
    if (one.told.get('meets') === name && !say(one.id, { meets, ways: its })) one.told.delete('meets')
  }
  const tracks = (): Tracks => ({ video: picture?.readyState === 'live' ? picture : undefined })

  /** Their sound comes here, and it's written down here. */
  function listens(one: Mine) {
    const is = about.get(one.id),
      { hears, stream } = more.get(one.id) ?? {},
      track = hears === 'sent' ? stream?.getAudioTracks()[0] : undefined,
      wants = track && is ? `${track.id} ${is.language}` : undefined
    if (wants === one.earFor) return
    one.ear?.close()
    one.ear = undefined
    one.earFor = wants
    if (!track || !is || !farEar) return
    // A browser gives the sound of somebody else's track only once something plays it, and nobody has to hear it.
    const plays = new Audio()
    plays.muted = true
    plays.srcObject = new MediaStream([track])
    void plays.play().catch(() => {})
    // Every ear counts from one. The first thing it hears isn't the first thing the one before it heard.
    const { language } = is,
      name = `far${++one.ears}`,
      ear = farEar.opens({
        track,
        language,
        hears: (it) => heard(one, { ...it, id: `${name}:${it.id}` }),
        sound: (talks) => {
          one.talks = talks
          sounds()
        },
        // It can't be done here either, so they type.
        lost: (why) => {
          if (why.code === 'hears-nothing' || why.code === 'no-internet') return know(one.id, { why })
          more.set(one.id, { ...more.get(one.id), why })
          plan()
          show()
        },
        back: () => know(one.id, { why: undefined }),
      })
    one.ear = {
      ...ear,
      close() {
        ear.close()
        plays.srcObject = null
      },
    }
  }

  /* ---------- what they say ---------- */

  let give: EarOptions['hears'] | undefined, sounding: EarOptions['sound'] | undefined
  const drafts = new Map<string, Parameters<EarOptions['hears']>[0]>()
  const twins = onlyOnce((who, it) => {
    const one = those.get(who)
    if (!one) return
    const words = {
      id: `${one.n}:${it.id}`,
      words: it.words,
      isFinal: it.isFinal,
      ...(it.unsure && { unsure: it.unsure.map(({ word, or }) => ({ word, ...(or !== undefined && { or }) })) }),
      ...(it.isUnclear && { isUnclear: true }),
      language: about.get(who)?.language ?? ENGLISH,
    }
    if (it.isFinal || !it.words) drafts.delete(words.id)
    else drafts.set(words.id, words)
    const open = [...drafts.keys()].filter((id) => numberIn(id) === one.n)
    for (const id of open.slice(0, -LINK.mostUnfinished)) {
      give?.({ ...drafts.get(id)!, isFinal: true })
      drafts.delete(id)
    }
    if (it.words) goesOn(one)
    give?.(words)
  })
  /** Two of them at once, seen from their words: whoever's words go on is talking. Phones on one table hear the same voice, so they count as one. */
  const talkedAt = new Map<string, number>()
  let atOnce: number[] = [],
    isFineUntil = 0,
    counting: ReturnType<typeof setInterval> | undefined
  function goesOn({ id }: Mine) {
    talkedAt.set(room.some((guest) => guest.id === id && guest.isHere) ? 'here' : id, performance.now())
    counting ??= setInterval(counts, LINK.countsEveryMs)
  }
  function counts() {
    const at = performance.now(),
      many = [...talkedAt.values()].filter((when) => at - when < LINK.stillTalksMs).length,
      hard = talk?.now.hard
    atOnce = atOnce.filter((when) => at - when < PEOPLE.togetherInMs)
    if (many > 1) atOnce.push(at)
    const together = atOnce.length * LINK.countsEveryMs,
      is = hard === 'together' ? together > PEOPLE.apartMs : !hard && at > isFineUntil && together > PEOPLE.togetherMs
    if (is !== (hard === 'together')) putPeople?.({ hard: is ? 'together' : undefined })
    if (!many && !atOnce.length) {
      clearInterval(counting)
      counting = undefined
    }
  }
  /** Only phones in one room can have heard the same thing. */
  const heard = (one: Mine, it: FarHearing) =>
    twins.take(one.id, it, !room.some(({ id, isHere }) => id === one.id && isHere))
  const sounds = () => sounding?.([...those.values()].some(({ talks }) => talks))

  function takes(from: string, it: FromGuest) {
    const one = those.get(from),
      guest = room.find(({ id }) => id === from)
    if (!one || guest?.stands !== 'in') return
    if ('is' in it) {
      if (it.isBack) forgets(one)
      if (about.get(from)?.language !== it.is.language) more.set(from, { ...more.get(from), why: undefined })
      about.set(from, it.is)
      if (it.is.forget) unkept.set(one.n, true)
      else if (unkept.has(one.n)) unkept.set(one.n, false)
      plan()
      return show()
    }
    if ('heard' in it || 'typed' in it) {
      // They say it again until they know that it came.
      if (it.n !== undefined) {
        say(from, { got: [it.n] })
        const name = `${guest.visit} ${it.n}`
        if (one.seen.has(name)) return
        one.seen.add(name)
        if (one.seen.size > LINK.mostSeen) one.seen.delete(one.seen.values().next().value!)
      }
      if ('heard' in it) return heard(one, { ...it.heard, id: `${guest.visit.slice(0, 8)}:${it.heard.id}` })
      // Their own page doesn't let them type more.
      if (it.typed.words.length > LINK.mostTyped) return
      return talk?.typed(it.typed.words, {
        id: `${one.n}:typed:${it.typed.id}`,
        language: about.get(from)?.language ?? ENGLISH,
      })
    }
    if ('loud' in it) one.loud = it.loud
    if ('talks' in it) {
      one.talks = it.talks
      sounds()
    }
    if ('voice' in it) voices.news(from, it.voice)
    if ('join' in it) one.way?.take(it.join)
  }

  /* ---------- the voice, where they are ---------- */

  const chosen = theChosen(sound),
    here = newVoice({
      sound: (words) => (kept?.words === words && kept.sound ? Promise.resolve(kept.sound) : sound(words)),
    })
  /** Fetched once, for everybody. It only ever goes with its own words. */
  let kept: { words: string; sound: Blob | undefined } | undefined
  const inOther = new Map<string, Promise<Turned>>()
  /** What stands on their page, too. */
  const done = new Map<string, Turned>()
  function turnedInto(words: string, language: string): Promise<Turned> {
    if (isEnglish(language)) return Promise.resolve({ words })
    const name = nameOf(words, language),
      before = inOther.get(name) ?? into(words, ENGLISH, language)
    inOther.set(name, before)
    void before.then(
      (its) => {
        done.set(name, its)
        tellSoon()
      },
      () => inOther.delete(name),
    )
    return before
  }
  /** Everybody who's saying something for us right now. */
  const voices = (() => {
    type Going = {
      ends: (is: Spoken) => void
      part: (is: number) => void
      begins: () => void
      long: number
      late: ReturnType<typeof setTimeout> | undefined
      id: string
    }
    const going = new Map<string, Going>()
    const waits = (one: Going) => {
      clearTimeout(one.late)
      one.late = setTimeout(() => one.ends('cannot'), LINK.voiceLateMs)
    }
    return {
      async say(
        id: string,
        who: string,
        words: string,
        language: string,
        loud: number,
        news: { begins: () => void; part: (is: number) => void },
      ): Promise<Spoken> {
        const ended = Promise.withResolvers<Spoken>(),
          blob = isEnglish(language) && kept?.words === words ? kept.sound : undefined
        const letters = blob ? asLetters(new Uint8Array(await blob.arrayBuffer())) : '',
          pieces = Math.ceil(letters.length / LINK.pieceLetters)
        const one: Going = {
          id,
          long: words.length,
          late: undefined,
          begins: news.begins,
          part: news.part,
          ends(how) {
            clearTimeout(one.late)
            if (going.get(who) === one) going.delete(who)
            ended.resolve(how)
          },
        }
        going.get(who)?.ends('stopped')
        going.set(who, one)
        if (!say(who, { say: { id, words, language, loud, pieces } })) {
          one.ends('cannot')
          return ended.promise
        }
        for (let at = 0; at < pieces; at += 1)
          say(who, { piece: { id, at, sound: letters.slice(at * LINK.pieceLetters, (at + 1) * LINK.pieceLetters) } })
        waits(one)
        return ended.promise
      },
      news(who: string, { id, is: what, upTo }: VoiceNews) {
        const one = going.get(who)
        if (one?.id !== id) return
        waits(one)
        if (what === 'begins') return one.begins()
        if (what === 'goes on') return one.part(Math.min(1, (upTo ?? 0) / Math.max(1, one.long)))
        one.ends(what === 'press' ? 'cannot' : what)
      },
      gone(who: string) {
        going.get(who)?.ends('stopped')
      },
      stop() {
        for (const who of going.keys()) say(who, { hush: true })
        for (const one of going.values()) one.ends('stopped')
      },
    }
  })()
  let turn = 0
  /** Who only read a sentence, because it may say something else in their language. When it's said after all, it's for them alone: the others have heard it. */
  const onlyRead = new Map<string, Set<string>>()
  /** Written when nobody was there, and then said to whoever came. So it was for them. */
  const waited = new Map<string, Set<string>>()
  const isFor = (one: Mine, { id, at }: { id: string; at: number }) =>
    wasIn(one, at) || Boolean(waited.get(id)?.has(one.id))
  const voice: Voice = {
    can: async () => true,
    async say(words, _, news: SayNews, loud = 0) {
      const mine = ++turn,
        isGone = () => mine !== turn,
        written = talk?.now.lines.find(({ id }) => id === news.line)
      /** Whoever was somewhere else when it was written doesn't hear it either. */
      const whom = () => inside().filter((one) => !written || isFor(those.get(one.id)!, written))
      if (!inside().length) return 'press'
      if (written && !news.isSure && ![...those.values()].some((one) => wasIn(one, written.at)))
        waited.set(written.id, new Set([...(waited.get(written.id) ?? []), ...inside().map(({ id }) => id)]))
      // The others talk on, and it doesn't stand in their way until somebody comes back.
      if (!whom().length) return 'stopped'
      const id = news.line ?? crypto.randomUUID(),
        late = news.isSure ? onlyRead.get(id) : undefined
      const languages = [...new Set(whom().map((one) => baseOf(isOf(one).language)))]
      const others = await Promise.all(
        languages
          .filter((one) => !isEnglish(one))
          .map(async (language) => ({
            language,
            ...(await turnedInto(words, language).catch((): Partial<Turned> => ({}))),
          })),
      )
      // English is better than nothing, and it's there to be read.
      if (languages.some(isEnglish) || others.some((one) => !one.words)) {
        const its = await chosen.get(words, ENGLISH)
        if (!isGone()) kept = { words, sound: its }
      }
      if (isGone()) return 'stopped'
      const saysTo = (language: string) => {
        const inTheirs = others.find((one) => one.language === baseOf(language))?.words
        return inTheirs ? { words: inTheirs, language } : { words, language: ENGLISH }
      }
      const read = others.flatMap((one) => one.words ?? []).join(' · '),
        shown = read || words,
        lost = others.find((one) => one.lost)?.lost
      if (read) news.turned?.({ words: read, ...(lost && { lost }) })
      // Those who listen may have gone while it was got ready.
      const hears = (one: Guest) =>
        late
          ? late.has(one.id)
          : news.isSure || !others.find(({ language }) => language === baseOf(isOf(one).language))?.lost
      const present = whom(),
        there = present.filter(hears),
        far = there.filter((one) => !one.isHere),
        near = [...new Set(there.filter((one) => one.isHere).map((one) => baseOf(isOf(one).language)))]
      if (!present.length) return inside().length ? 'stopped' : 'press'
      if (!news.isSure) onlyRead.set(id, new Set(present.filter((one) => !hears(one)).map((one) => one.id)))
      if (!there.length) return 'doubt'
      let hasBegun = false
      const begins = () => {
          if (hasBegun || isGone()) return
          hasBegun = true
          news.begins()
        },
        parts = new Map<string, number>(),
        part = (who: string, at: number) => {
          parts.set(who, at)
          if (!isGone()) news.upTo(Math.round(Math.max(...parts.values()) * shown.length))
        }
      const all = [
          ...far.map((one) => {
            const said = saysTo(isOf(one).language)
            return voices.say(late ? crypto.randomUUID() : id, one.id, said.words, said.language, loud, {
              begins,
              part: (at) => part(one.id, at),
            })
          }),
          // On a table one device speaks: this one. Every phone at once would be an echo.
          ...(near.length
            ? [
                (async (): Promise<Spoken> => {
                  let ends: Spoken = 'cannot'
                  for (const language of near) {
                    const said = saysTo(language)
                    ends = await here.say(
                      said.words,
                      said.language,
                      { begins, upTo: (at) => part('here', at / Math.max(1, said.words.length)) },
                      loud,
                    )
                    if (isGone() || ends === 'press') break
                  }
                  return ends
                })(),
              ]
            : []),
        ],
        ends = await Promise.all(all)
      if (isGone()) return 'stopped'
      // Nobody was left to hear the end of it. Whoever comes back may have heard it all the same: their device knows it by its name.
      if (ends.every((one) => one === 'stopped')) return inside().length ? 'stopped' : 'press'
      if (ends.includes('said')) {
        news.upTo(shown.length)
        return 'said'
      }
      return ends.includes('press') ? 'press' : 'cannot'
    },
    wake: here.wake,
    anew() {
      chosen.anew()
      here.anew()
    },
    stop() {
      turn += 1
      voices.stop()
      here.stop()
    },
    close() {
      voice.stop()
      here.close()
    },
  }

  /* ---------- what they see of it ---------- */

  let soon: ReturnType<typeof setTimeout> | undefined
  const tellSoon = () => {
    soon ??= setTimeout(() => {
      soon = undefined
      tellNow()
    }, LINK.tellsEveryMs)
  }
  const tellNow = () => {
    for (const { id } of inside()) {
      const one = those.get(id)
      if (one && !one.isNew) {
        tellTurn(one)
        tellLines(one)
      }
    }
  }
  const tellTurn = (one: Mine) =>
    once(one, 'turn', { turn: talk?.now.turn ?? 'listening', isAway, camera: Boolean(tracks().video), isTurned })
  /** What was said while they were in, and nothing from before that, or from when they had been taken out. */
  function linesFor(one: Mine): Shown[] {
    const language = about.get(one.id)?.language ?? ENGLISH
    return (talk?.now.lines ?? [])
      .filter((said) => isFor(one, said))
      .slice(-LINK.tellsBack)
      .flatMap((said): Shown[] => {
        if (one.had.has(said.id)) {
          const its = one.had.get(said.id)
          return its ? [its] : []
        }
        if (said.by === 'you') {
          if (said.isHello || said.is === 'late' || said.is === 'doubt') return []
          const { words: theirs, lost } =
            (isEnglish(language) ? undefined : done.get(nameOf(said.words, language))) ?? {}
          return [
            {
              id: said.id,
              by: 'host',
              words: said.words,
              ...(theirs && { theirs }),
              ...(lost && { lost }),
              isDraft: false,
              ...((said.is === 'waits' || said.is === 'press') && { waits: true }),
            },
          ]
        }
        const whose = [...those.values()].find(({ n }) => n === said.voice)
        if (!whose) return []
        const isSame = whose === one || baseOf(said.language ?? ENGLISH) === baseOf(language)
        return [
          {
            id: said.id,
            by: whose.id,
            name: whose.name,
            words: isSame ? said.words : (said.english ?? said.words),
            isDraft: said.isDraft,
            ...(!isSame && said.lost && { lost: said.lost }),
          },
        ]
      })
  }
  function tellLines(one: Mine) {
    const isAll = !one.told.has('lines'),
      all = linesFor(one),
      there = new Set(all.map(({ id }) => id)),
      lines = all.filter((its) => one.sent.get(its.id) !== JSON.stringify(its)),
      gone = [...one.sent.keys()].filter((id) => !there.has(id))
    if (!isAll && !lines.length && !gone.length) return
    if (!say(one.id, { talk: talkId, lines, gone, isAll })) return
    one.told.set('lines', '')
    for (const its of lines) one.sent.set(its.id, JSON.stringify(its))
    for (const id of gone) one.sent.delete(id)
  }

  /** Where a talk has its microphone. Here it's theirs, all of them. */
  const mic: Mic = {
    track: undefined,
    level: () => {
      const all = inside()
      return all.length ? Math.max(...all.map(({ id }) => those.get(id)?.loud ?? 0)) : undefined
    },
    sound: () => () => {},
    openRaw: async () => {},
    rawLevel: () => undefined,
    gone: () => () => {},
    close() {},
  }
  return {
    get now() {
      return now
    },
    code,
    listen(hear: () => void) {
      hearing.add(hear)
      return () => {
        hearing.delete(hear)
      }
    },
    /** For the talk itself. */
    talks: {
      call: { opens: async () => mic, voice, isGreeted: true },
      ear: ({ hears: gives, sound: talks }: EarOptions): Ear => {
        give = gives
        sounding = talks
        return {
          lateMs: 0,
          again() {},
          close() {
            give = sounding = undefined
          },
        }
      },
      link: {
        people: ({ tell }: { tell: (change: Partial<TalkNow>) => void }): People => {
          putPeople = tell
          return {
            hear: names,
            hush() {},
            begins() {},
            said() {},
            isMine: () => false,
            of: (id) => ({ voice: numberIn(id) }),
            name() {},
            same() {},
            was() {},
            canFix: () => false,
            /** They said it's fine, so it isn't said again at once. */ fine() {
              isFineUntil = performance.now() + PEOPLE.fineForMs
              atOnce = []
            },
            close() {
              putPeople = undefined
            },
          }
        },
        forgets: (id: string, name?: string) =>
          unkept.get(numberIn(id)) === true || (name !== undefined && refused().includes(name)),
        isAnybody: () => inside().length > 0,
      },
    },
    /** What's said in it goes to them. */
    with(its: Talk) {
      stopsTalk?.()
      talk = its
      stopsTalk = its.listen(tellSoon)
      names()
    },
    /** In a press: from then on this device may speak, too. */
    wake: here.wake,
    /** `no`: not now, or not any more. It can be said before the line is there. */
    lets(id: string, to: 'in' | 'no') {
      asked.delete(id)
      decided.set(id, to)
      decides()
    },
    isHere: (who: string, its: boolean) => line.ask({ isHere: its, who }),
    /** Who asked for their words not to stay, also when they've left. */
    refused,
    /** They speak this, and their browser didn't know. */
    speaks: (id: string, language: string) => say(id, { speaks: language }),
    /** What your camera sees, for everybody who's somewhere else. `isMirrored`: it stands the wrong way round in it. */
    camera(track: MediaStreamTrack | undefined, isMirrored = false) {
      if (picture === track && isTurned === isMirrored) return
      picture = track
      isTurned = isMirrored
      for (const one of those.values()) one.way?.sends(tracks())
      tellSoon()
    },
    away(its: boolean) {
      if (its !== isAway) {
        isAway = its
        tellSoon()
      }
    },
    again: line.again,
    close() {
      if (isOver) return
      isOver = true
      clearTimeout(soon)
      clearInterval(counting)
      stopsTalk?.()
      twins.close()
      voice.close()
      for (const one of those.values()) {
        one.way?.close()
        one.ear?.close()
      }
      line.close()
      hearing.clear()
    },
  }
}
