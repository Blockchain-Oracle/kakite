// What you say, one sentence after the other: it waits, it's held so you can take it back, the voice says it, and it was said. Nothing else calls the voice.
import { asFault } from '../faults.ts'
import { isSafari } from '../hearing/ear.ts'
import { LEVEL } from '../hearing/numbers.ts'
import { ENGLISH } from '../languages.ts'
import type { Line, Yours } from './kinds.ts'
import { asHeard } from './lines.ts'
import { TALK, VOICE } from './numbers.ts'
import type { People } from './people.ts'
import type { Room } from './room.ts'
import type { State } from './state.ts'
import { saidUpTo } from './steer.ts'
import type { Voice } from './voice.ts'

const pause = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

export type Saying = ReturnType<typeof newSaying>
export function newSaying(talk: State, { voice, people, room }: { voice: Voice; people: People; room: Room }) {
  const { call, sound, into, tell, change, add, drop, isOver, isEnglish, lively } = talk
  /** Not said yet, taken back before anybody could hear it, and when an old one was wanted all the same. */
  const pending = new Set<string>(),
    dropped = new Set<string>(),
    heldUntil = new Map<string, number>(),
    agreed = new Map<string, number>(),
    /** Somebody has heard all of it. That stays so, whatever becomes of saying it to the others. */
    wasHeard = new Set<string>(),
    /** They've read what it is in the other language. */
    looked = new Set<string>()
  let speaking = Promise.resolve(),
    hasTalked = Boolean(call?.isGreeted),
    press: PromiseWithResolvers<void> | undefined,
    /** When a call could hear them again. */
    heardAt = 0,
    forgetsTaken: ReturnType<typeof setTimeout> | undefined

  /* ---------- it stands there, and waits for its turn ---------- */

  /** `holdsMs`: so long it stands there before anybody hears it. */
  function say(words: string, more: Partial<Yours> = {}, holdsMs = 0) {
    const line: Yours = {
      by: 'you',
      id: crypto.randomUUID(),
      at: Date.now(),
      words,
      is: holdsMs ? 'held' : 'waits',
      ...(holdsMs && { holdsMs }),
      upTo: 0,
      ...more,
    }
    if (holdsMs) heldUntil.set(line.id, performance.now() + holdsMs)
    hasTalked = true
    lively()
    tell({ taken: undefined })
    add(line)
    queue(line)
  }
  function queue(line: Yours) {
    pending.add(line.id)
    speaking = speaking
      .then(() => sayNow(line))
      .catch(() => {})
      .then(() => {
        pending.delete(line.id)
      })
  }
  /** Quiet for a moment, or long enough that they'd wait for you. */
  async function theirPause(most: number = TALK.waitsForThemMs) {
    for (const until = performance.now() + most; talk.now.turn === 'talking' && performance.now() < until;)
      await pause(LEVEL.lookEveryMs)
  }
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
  /** Everybody can see it for a moment before anybody hears it. Its sound comes meanwhile, so nobody waits twice. */
  async function isLetGo(id: string, theirs: string) {
    const until = heldUntil.get(id)
    if (until === undefined) return true
    if (isEnglish(talk.now.language)) void sound(theirs).catch(() => {})
    await pause(Math.max(0, until - performance.now()))
    heldUntil.delete(id)
    if (isOver() || dropped.has(id)) return false
    change<Yours>(id, { is: 'waits' })
    return true
  }

  /* ---------- it's said ---------- */

  const isLate = ({ id, at }: Yours) => heardAt - (agreed.get(id) ?? at) > TALK.stillFitsMs
  async function sayNow(line: Yours): Promise<void> {
    const { id } = line,
      { language } = talk.now
    if (dropped.has(id) || isOver()) return
    // A hello is only as good as what comes after it.
    const means = line.isHello
      ? talk.now.lines.find(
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
    const latest = () => talk.now.lines.find((one): one is Yours => one.by === 'you' && one.id === id) ?? line
    let theirs = line.words
    if (!isEnglish(language)) {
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
    if (!voice.can(language)) return change<Yours>(id, { is: 'read' })
    if (!(await isLetGo(id, theirs))) return
    await theirPause(line.loud ? TALK.turnWaitsMs : undefined)
    if (isOver() || dropped.has(id)) return
    if (theirs === line.words) theirs = latest().words
    void talk.mic?.openRaw()
    talk.saying = line
    // In a call your own voice never comes back.
    if (!call) people.hush(true)
    tell({})
    const its = room.beforeVoice()
    const is = await voice.say(
      theirs,
      language,
      {
        line: id,
        isSure: looked.has(id),
        begins: () => {
          its.begins(theirs)
          change<Yours>(id, { is: 'saying' })
        },
        upTo: (upTo) => change<Yours>(id, { upTo }),
        turned: ({ words, lost }) => change<Yours>(id, { theirs: words, ...(lost && { lost }) }),
      },
      latest().loud,
    )
    talk.saying = undefined
    const isUnheard = its.ends(`${theirs} ${latest().theirs ?? ''}`) && is === 'said'
    if (!call) {
      setTimeout(() => {
        if (!talk.saying) people.hush(false)
      }, VOICE.leavesMs)
    }
    lively()
    if (is === 'press' && !dropped.has(id) && !wasHeard.has(id)) {
      await waitsFor(id, 'press')
      return sayNow(line)
    }
    if (is === 'said') wasHeard.add(id)
    if (wasHeard.has(id))
      tell({
        lines: talk.now.lines.map((one) =>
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
    if (!call && isSafari()) talk.ear?.again()
    tell({})
  }

  /* ---------- it isn't said after all ---------- */

  /** It won't be said. What some of them have heard already stays there. */
  const leaves = (id: string) => {
    if (wasHeard.has(id))
      tell({ lines: talk.now.lines.map((one) => (one.id === id && one.by === 'you' ? asHeard(one) : one)) })
    else drop(id)
  }
  /** Hands only take back what nobody has heard yet: while the voice speaks, they're the next sentence already. */
  function takeBack(by: 'hands' | 'press') {
    const its = talk.now.lines.filter(
        (one): one is Yours =>
          one.by === 'you' && pending.has(one.id) && !wasHeard.has(one.id) && (by === 'press' || one.is === 'held'),
      ),
      last = its.findLast((one) => !one.isHello)
    if (!last) return
    const begun = its.find((one) => one.is === 'saying'),
      words = begun ? saidUpTo(begun.theirs ?? begun.words, begun.upTo) : last.words
    if (by === 'press') hush()
    else
      for (const { id } of its) {
        dropped.add(id)
        drop(id)
      }
    clearTimeout(forgetsTaken)
    tell({ taken: { words, isBegun: Boolean(begun) } })
    forgetsTaken = setTimeout(() => tell({ taken: undefined }), TALK.takenMs)
  }
  /** Nothing more is said: not the rest of this one, and nothing that waits. `isLeft`: it stays there, to be read instead. */
  function hush(isLeft = false) {
    for (const id of pending) dropped.add(id)
    if (talk.now.lines.some((one) => one.by === 'you' && one.isHello && one.is !== 'saying' && one.is !== 'said'))
      hasTalked = false
    tell({
      lines: talk.now.lines.flatMap((one): Line[] => {
        if (one.by === 'them' || !dropped.has(one.id)) return [one]
        if (wasHeard.has(one.id)) return [asHeard(one)]
        if (one.is === 'saying') return [{ ...one, is: 'said', isCut: true }]
        return isLeft && !one.isHello ? [{ ...one, is: 'read' }] : []
      }),
    })
    voice.stop()
    goOn()
  }

  return {
    say,
    leaves,
    takeBack,
    hush,
    /** They know who's talking. */
    get hasTalked() {
      return hasTalked
    },
    /** The first press on the page: from then on it may speak. */
    wake() {
      voice.wake()
      if (call) heardAt = Date.now()
      goOn()
    },
    /** About one that waited too long. */
    late(id: string, isWanted: boolean) {
      if (isWanted) {
        agreed.set(id, Date.now())
        change<Yours>(id, { is: 'waits' })
      } else {
        dropped.add(id)
        leaves(id)
      }
      heardAt = Date.now()
      goOn()
    },
    /** What it may say wrong in their language: said all the same. */
    sayAnyway(id: string) {
      const line = talk.now.lines.find((one): one is Yours => one.by === 'you' && one.id === id)
      if (!line || isOver()) return
      looked.add(id)
      agreed.set(id, Date.now())
      change<Yours>(id, { is: 'waits', upTo: 0, isLooked: true })
      queue(line)
    },
    /** Yours at the end of the talk. What was stopped in the middle is only what they heard of it. */
    atTheEnd: (one: Yours): Yours =>
      wasHeard.has(one.id) ? asHeard(one) : one.is === 'saying' ? { ...one, is: 'said', isCut: true } : one,
    close() {
      clearTimeout(forgetsTaken)
      talk.saying = undefined
      goOn()
    },
  }
}
