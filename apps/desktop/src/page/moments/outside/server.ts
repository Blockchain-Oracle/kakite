// Our server, pretended inside the page. Nothing leaves it. What it doesn't know is said in `missing`, and never made up.
import { anyway, asksAnyway, LEAVE_IT } from '@kakite/core/kept/changed-since'
import { keyCalled } from '@kakite/core/apps/app'
import type { Card, ToCards } from '@kakite/core/cards/card'
import type { Said, ToTone } from '@kakite/core/cards/tone'
import type { Awaits } from '@kakite/core/inbox/awaits'
import type { MadeFile, ToFiles } from '@kakite/core/kept/file'
import type { Job } from '@kakite/core/kept/job'
import type { Puts } from '@kakite/core/kept/puts'
import type { Writes } from '@kakite/core/kept/writes'
import type { Change, Thing } from '@kakite/core/kept/thing'
import { Fault } from '@kakite/core/faults'
import { wavOf } from '@kakite/core/hearing/wav'
import type { Written } from '@kakite/core/asking/writing'
import { card as aCard, job, type Facts } from './facts.ts'
import signs from './pictures/signs.mp4?url'

const json = (what: unknown, status = 200) =>
  new Response(JSON.stringify(what), { status, headers: { 'content-type': 'application/json' } })

/** `live` says "there's something new" on every open line. */
/** It isn't only here for a day any more. */
const says = (its: unknown) =>
  its instanceof Blob ? new Response(its) : its instanceof Fault ? json({ code: its.code }, 503) : json(its)
const WRITES_MS = 1_200,
  /** So long the voice takes for a letter. */ LETTER_MS = 65,
  RATE = 8_000
const kept = ({ until: _, ...one }: MadeFile): MadeFile => one

export function pretendServer(facts: Facts, missing: string[]) {
  let now = facts,
    /** How often the card came in front of them. */ looks = 0,
    n = facts.things.length + facts.cards.length ? 1_000 : 0,
    isReadAgain = false,
    /** What each film says. That's settled when it's sent, so a slow one doesn't get the words of the next. */
    films = new Map<string, { first: string | undefined; isAgain: boolean }>(),
    /** What comes of something they ask for isn't there before they've asked. */
    notYet = new Set([facts.does, facts.thenDoes].flatMap((its) => its?.steps?.map(({ card }) => card) ?? []))
  const lines = new Set<EventTarget>(),
    tell = () => {
      for (const line of lines) line.dispatchEvent(new MessageEvent('message', { data: 'new' }))
    }
  const news = () => ({
    person: now.person?.id,
    n,
    more: false,
    things: now.things,
    cards: now.cards.filter(({ id }) => !notYet.has(id)),
    jobs: now.jobs,
    apps: now.apps,
    files: now.files,
  })
  /** What the one who writes makes of it. Without anything from the moment: just those words. */
  const writes = ({ words = '', sees }: { words?: string; sees?: unknown }): Written => ({
    is: now.does ? 'more' : 'words',
    words,
    look: [],
    left: [],
    ...now.writes,
    // Nobody can draw on what they haven't seen.
    ...(now.writes?.marks && !sees && { is: 'look' }),
  })
  /** They asked for something to be done, and it's done: what the moment says comes of it. */
  const does = (asked: {
    do?: string
    id?: string
    words?: string
    step?: string
    routine?: string
    file?: string
    letter?: Job['letter']
    writes?: Writes
    puts?: Puts
  }) => {
    const { since } = now,
      // They were asked if it still goes, and this is their answer.
      isOut = asked.do === 'say' && since && asked.words === anyway(since)
    if (asked.do === 'undo' || (asked.do === 'say' && since)) {
      n += 1
      const back = (one: Job): Job =>
        since && !isOut
          ? {
              ...one,
              n,
              ...(asked.do === 'undo'
                ? {
                    stands: 'asking',
                    question: { says: asksAnyway(since), choices: [LEAVE_IT, anyway(since)], may: true, since },
                  }
                : { stands: 'done', question: undefined, says: 'I left it as it is.' }),
            }
          : {
              ...one,
              n,
              stands: 'done',
              question: undefined,
              ...(since && { says: `It’s out of ${since.app}.` }),
              steps: one.steps.map((step) =>
                step.id === asked.step || !asked.step ? { ...step, stands: 'undone', canUndo: false } : step,
              ),
            }
      const undone = new Set(now.jobs.find(({ id }) => id === asked.id)?.steps.flatMap(({ files: its }) => its ?? []))
      now = {
        ...now,
        jobs: now.jobs.map((one) => (one.id === asked.id ? back(one) : one)),
        files: now.files.map((one) => (asked.do === 'undo' && undone.has(one.id) ? { ...one, n, gone: true } : one)),
      }
      return { ...news(), jobs: now.jobs.filter(({ id }) => id === asked.id) }
    }
    if (asked.do !== 'ask' || !now.does) return news()
    const made: Job = {
      ...job(asked.words ?? ''),
      ...now.does,
      id: asked.id!,
      ...(asked.file && { file: asked.file }),
      ...(asked.letter && { letter: { at: asked.letter.at, thread: asked.letter.thread } }),
      ...(asked.writes && { writes: { words: asked.writes.words, time: asked.writes.time } }),
      ...(asked.puts && { puts: asked.puts }),
    }
    // It comes again and again, and that's the one it says so about.
    if (asked.routine)
      made.steps = made.steps.map((one) => (one.id.startsWith('again:') ? { ...one, due: asked.routine! } : one))
    n += 1
    const its = new Set(made.steps.map(({ card }) => card))
    notYet = new Set([...notYet].filter((one) => !its.has(one)))
    now = {
      ...now,
      jobs: [...now.jobs, { ...made, n }],
      does: now.thenDoes ?? now.does,
      cards: now.cards.map((one) =>
        its.has(one.id)
          ? {
              ...one,
              n,
              group: made.id,
              ...(asked.writes && { words: asked.writes.words, about: asked.writes.about }),
            }
          : one,
      ),
    }
    // The card it became isn't in the answer. Every page hears that there's something new, like from the real one.
    setTimeout(tell)
    return { ...news(), jobs: now.jobs.slice(-1) }
  }
  /** Their yes, and taking it back. Nothing goes anywhere. */
  const cards = (asked: ToCards) => {
    const stands = {
        yes: 'counting',
        release: 'sent',
        stop: 'waiting',
        back: 'waiting',
        drop: 'gone',
        undrop: 'waiting',
        // Only the Mac it was made on can press it, and it says how that went.
        ended: 'sent',
        ...(asked.do === 'looked' && { looked: asked.found === 'there' ? ('sent' as const) : ('waiting' as const) }),
      } as const,
      ids =
        'cards' in asked
          ? asked.cards.map(({ id }) => id)
          : 'ids' in asked
            ? asked.ids
            : [asked.id, ...('also' in asked ? (asked.also ?? []).map(({ id }) => id) : [])],
      to = asked.do in stands ? { stands: stands[asked.do as keyof typeof stands] } : undefined
    n += 1
    if (asked.do === 'look') looks += 1
    /** What lies in the bin only comes back when they want it back. */ const isOut = (one: Card) =>
      one.stands === 'gone' && asked.do !== 'undrop'
    /** Somebody asked alone isn't waited for after that. With several it goes on for the others. */
    const waits = ({ over: _, ...its }: Awaits): Awaits | undefined =>
      asked.do === 'told'
        ? its.many && { ...its, reminded: true }
        : asked.do === 'round' && asked.is !== 'on'
          ? { ...its, [asked.is]: true }
          : its
    const changed = ({ awaits: its, ...one }: Card): Card => {
      const awaits = its && waits(its)
      return {
        ...one,
        n,
        ...(awaits && { awaits }),
        ...to,
        ...(asked.do === 'yes' && { attempt: one.attempt + 1 }),
        ...(asked.do === 'look' && looks > 1 && now.inDrafts),
        ...(asked.do === 'looked' && { draft: undefined, why: undefined, sentThere: true }),
        ...(asked.do === 'release' && (one.here ? { stands: 'sending' as const } : now.goes)),
        ...(asked.do === 'change' && { words: asked.words, print: `${one.print}+` }),
      }
    }
    if (asked.do === 'ready') {
      const { app, to: who, words = '', id: holds } = asked.holds,
        logo = keyCalled(app),
        here = { device: asked.device, holds, inBox: true as const }
      now = {
        ...now,
        cards: [
          ...now.cards,
          aCard(words, { id: asked.id, n, app, to: who ? [{ name: who }] : [], here, ...(logo && { logo }) }),
        ],
      }
    }
    now = {
      ...now,
      cards: now.cards.map((one) => (ids.includes(one.id) && !isOut(one) ? changed(one) : one)),
    }
    return { ...news(), cards: now.cards.filter(({ id }) => ids.includes(id)) }
  }
  /** The same words warmer or shorter. Somebody writes them, so it takes a moment. */
  const tone = async ({ id, print, way }: ToTone) => {
    await new Promise((next) => {
      setTimeout(next, WRITES_MS)
    })
    const one = now.cards.find((its) => its.id === id)!,
      words = now.tones?.[one.words]?.[way]
    if (!words) return new Fault('not-written')
    const ways: Said[] = [...(one.ways ?? [{ way: 'yours', words: one.words }]), { way, words }]
    now = { ...now, cards: now.cards.map((its) => (its.id === id ? { ...its, ways } : its)) }
    return cards({ do: 'change', id, print, words })
  }
  /** They pick one, throw one away, or want it back. */
  const files = (asked: ToFiles) => {
    n += 1
    const to: Partial<MadeFile> =
        asked.do === 'pick' ? { picked: true } : asked.do === 'bring back' ? { gone: false } : { gone: true },
      becomes = (one: MadeFile) => (asked.do === 'keep' ? kept(one) : { ...one, ...to })
    now = { ...now, files: now.files.map((one) => (one.id === asked.id ? { ...becomes(one), n } : one)) }
    return { ...news(), files: now.files.filter(({ id }) => id === asked.id) }
  }
  /** What they wrote or changed is kept, as long as the page is open. */
  const keeps = ({ changes }: { changes: Change[] }) => {
    const at = new Date().toISOString(),
      things = changes.map(({ saw: _, ...one }): Thing => ({ ...one, n: ++n, changedAt: at, gone: Boolean(one.gone) })),
      its = new Set(things.map(({ id }) => id))
    now = { ...now, things: [...now.things.filter(({ id }) => !its.has(id)), ...things] }
    return { person: now.person?.id, things }
  }
  const answers: Record<string, (asked: never) => unknown> = {
    'GET /api/me': () => ({ person: now.person, ways: { google: true, apple: true }, runs: true }),
    'GET /api/things': news,
    'POST /api/things': keeps,
    'POST /api/cards': cards,
    'POST /api/cards/tone': tone,
    'POST /api/jobs': does,
    'POST /api/files': files,
    'POST /api/writing': writes,
    // The live line is refused, so every sentence is read from its film, and those words come from the moment.
    'POST /api/signing/readings': ({ id }: { id: string }) => {
      films.set(id, { first: now.reads, isAgain: isReadAgain })
      isReadAgain = true
      return {}
    },
    // A voice nobody has to hear, as long as the real one would be.
    'POST /api/speaking': ({ words }: { words: string }) =>
      new Blob([wavOf(new Float32Array((words.length * LETTER_MS * RATE) / 1_000), RATE)], { type: 'audio/wav' }),
    'GET /api/me/devices': () => [],
    'GET /api/shared': () => [],
    'GET /api/signing': () => ({ left: 36_000 }),
    'POST /api/apps/calendar': () => ({ events: [] }),
    'GET /api/live': () => ({ address: 'ws://pretend', pass: '' }),
    'POST /api/live': () => ({ address: 'ws://pretend', pass: '' }),
  }
  const real = window.fetch
  window.fetch = async (to, how) => {
    const { pathname } = new URL(to instanceof Request ? to.url : to, location.href),
      asked = `${how?.method ?? 'GET'} ${pathname}`
    if (!pathname.startsWith('/api/')) return real(to, how)
    if (now.offline) throw new TypeError('Failed to fetch')
    const own = now.server[asked],
      body: unknown = typeof how?.body === 'string' ? JSON.parse(how.body) : {}
    if (asked in now.server) {
      return says(typeof own === 'function' ? await own(body) : own)
    }
    if (asked === 'POST /api/signing/lines') return json({ code: 'sign-speak-down' }, 503)
    // Whoever signs is the one from our website, and always signs the same.
    if (asked === 'POST /api/signing/back') return real(signs)
    if (asked.startsWith('PUT /api/signing/films/')) return json({})
    if (asked.startsWith('GET /api/signing/readings/')) {
      const { first = now.reads, isAgain = false } = films.get(pathname.split('/').at(-1)!) ?? {}
      if (isAgain && now.stillReads) return json({ now: 'reading' })
      const words = (isAgain && now.readsAgain) || first
      return json({ now: 'read', words, phrases: [] })
    }
    const answer = answers[asked]
    if (answer) return says(await answer(body as never))
    missing.push(asked)
    return json({ code: 'unknown' }, 503)
  }
  const Real = window.WebSocket
  /** An open line on which nobody says anything, until something is new. */
  class Line extends EventTarget {
    readyState = 1
    constructor() {
      super()
      lines.add(this)
      setTimeout(() => this.dispatchEvent(new Event('open')))
    }
    send() {}
    close() {
      lines.delete(this)
      this.dispatchEvent(new CloseEvent('close'))
    }
  }
  window.WebSocket = new Proxy(Real, {
    construct: (_, [address, how]: [string, string?]) =>
      String(address).includes('pretend') ? (new Line() as unknown as WebSocket) : new Real(address, how),
  })
  /** `quietly`: nobody hears of it until they ask. */
  return (change: Partial<Facts>, quietly = false) => {
    // A new sentence, and its own film is read for the first time.
    if (change.reads !== undefined) isReadAgain = false
    now = { ...now, ...change }
    if (quietly) return
    n += 1
    // It's a step further with what they asked for.
    const last = now.jobs.at(-1)
    if (change.does && last) {
      now = { ...now, jobs: [...now.jobs.slice(0, -1), { ...last, ...change.does, n }] }
    }
    tell()
  }
}
