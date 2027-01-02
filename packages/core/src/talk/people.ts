// Who said what in a talk, and how. A name can come a moment after the words, and it can still change: the words never wait for it.
// Nobody is recorded and nobody is known from before. What's kept is how a voice sounded, until the talk ends.
import type { Mic } from '../hearing/mic.ts'
import { A_WORD_MS } from '../hearing/numbers.ts'
import type { Talked } from '../hearing/second.ts'
import { asSentence } from '../hearing/sentences.ts'
import { newVoices } from '../hearing/voices.ts'
import type { SoundName } from '../hearing/sounds.ts'
import { partsOf } from '../signing/to-sign.ts'
import type { How, Line, Person, TalkNow, Theirs } from './kinds.ts'
import { PEOPLE, SOMEONE } from './numbers.ts'

export type { How, Person }
export { SOMEONE }
export const ME = 'Me'
export const nameOf = ({ n, name, isMe }: Person) => (isMe ? ME : (name ?? `Person ${n}`))
/** Nothing, as long as there's only one of them and nobody said who. */
export function saidBy(
  { people, who }: Pick<TalkNow, 'people' | 'who'>,
  line: Pick<Theirs, 'voice' | 'name'>,
): { name: string; person?: Person } | undefined {
  if (line.name) return { name: line.name }
  if (people.length < 2) return who ? { name: who } : undefined
  const person = people.find(({ id }) => id === line.voice)
  return person ? { name: nameOf(person), person } : line.voice === 'someone' ? { name: SOMEONE } : undefined
}

/** Who said what's being signed. Two of them in one of the signer's sentences, and nobody can say which of them it is right now. */
export function signedOf(now: Pick<TalkNow, 'lines' | 'people' | 'who'>, at: number) {
  const its = now.lines.filter(
      (one): one is Theirs => one.by === 'them' && Boolean(one.signed && one.signed.from <= at && at < one.signed.to),
    ),
    line = its.at(-1)
  return line && { line, by: its.every(({ voice }) => voice === line.voice) ? saidBy(now, line) : undefined }
}

/** Between the name of a sentence that was cut and the number of the piece. */
export const CUT = '~'
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const ENDS = /[.?!…。？！]["”’)]*$/
type Times = {
  /** When each word was written down, on the page's own clock. */ at: number[]
  isCut?: boolean
  /** It doesn't change any more by itself. */ isDone?: boolean
  /** Somebody said whose this is. */ told?: number
}
export type PeopleOptions = {
  now: () => TalkNow
  tell: (change: Partial<TalkNow>) => void
  /** A word is written down this long after it was said. */ late: () => number
  /** Its files came with the app. */ isHere: boolean
  /** This one can be cut, because its words are signed the way they are. */ mayCut: (line: Theirs) => boolean
  /** This many had a number before, in the same talk. */ before: number
  /** They want to see how it was said, and the guess at who's angry too. */ says: () => {
    how: boolean
    angry: boolean
  }
}

/** `of`: whose line it is, when that's known from the start. */
export type People = {
  hear: (mic: Mic) => void
  hush: (is: boolean) => void
  begins: (id: string) => void
  said: (id: string, at: number[] | undefined) => void
  isMine: (line: string) => boolean | Promise<boolean>
  of?: (line: string) => Pick<Theirs, 'voice'>
  name: (id: number, is: Pick<Person, 'name' | 'isMe'>) => void
  same: (keeps: number, goes: number) => void
  was: (lines: readonly string[], id: number | undefined) => void
  canFix: (line: string) => boolean
  /** Somebody talked since then. Only where voices are told from other sounds. */
  talked?: (since: number) => Talked | undefined
  fine: () => void
  close: () => void
}

export function newPeople({ now, tell, late, isHere, mayCut, before, says }: PeopleOptions): People {
  const voices = newVoices({
      changed: () => look(),
      feels: () => {
        const { how, angry } = says()
        return how && angry
      },
      isHere,
    }),
    times = new Map<string, Times>(),
    numbers = new Map<number, number>(),
    names = new Map<number, Pick<Person, 'name' | 'isMe'>>()
  let isOver = false,
    stops: (() => void) | undefined,
    calms: ReturnType<typeof setTimeout> | undefined,
    togetherAgainAt = 0

  const isMe = (id: number | undefined) => id !== undefined && Boolean(names.get(id)?.isMe)
  /** From the first word to the last, as it was said. */
  const span = ({ at }: Times) => ({ from: at[0]! - late() - A_WORD_MS, to: at.at(-1)! - late() + A_WORD_MS })

  function everybody(): readonly Person[] {
    // Two voices that turned out to be one keep the name somebody gave.
    for (const [id, its] of names) {
      const is = voices.now(id)
      if (is === id) continue
      names.delete(id)
      if (!names.has(is)) names.set(is, its)
    }
    const ids = voices.people
    for (const id of ids) if (!numbers.has(id)) numbers.set(id, before + numbers.size + 1)
    const all =
      ids.length > 1
        ? ids.map((id) => ({ id, n: numbers.get(id)!, ...names.get(id) })).toSorted((a, b) => a.n - b.n)
        : []
    return same(all, now().people) ? now().people : all
  }

  /** Two that turned out to be one, and it's the only one left: they still have the name somebody gave. */
  const onlyOne = () => {
    const [id, ...others] = voices.people
    return id !== undefined && !others.length ? names.get(id)?.name : undefined
  }

  /** Two people in one sentence: it's cut where the voice changes, at the end of a thought when there's one near. */
  function cut(line: Theirs, its: Times): Theirs[] {
    const words = line.words.split(/\s+/).filter(Boolean),
      { from, to } = span(its),
      turns = voices.stretches(from, to).filter(({ id }) => id !== undefined)
    if (words.length !== its.at.length || turns.length < 2) return [line]
    const cuts = turns
      .slice(1)
      .map((turn, i) => {
        const when = (turns[i]!.to + turn.from) / 2 + late(),
          at = its.at.findIndex((one) => one > when),
          near = at < 0 ? words.length : at
        const ends = words
          .flatMap((word, j) => (ENDS.test(word) && Math.abs(j + 1 - near) <= PEOPLE.cutsWithin ? [j + 1] : []))
          .toSorted((a, b) => Math.abs(a - near) - Math.abs(b - near))
        return ends[0] ?? near
      })
      .filter((at, i, all) => at > 0 && at < words.length && at > (all[i - 1] ?? 0))
    if (!cuts.length) return [line]
    let signed = line.signed?.from
    return [0, ...cuts].map((start, i): Theirs => {
      const end = cuts[i] ?? words.length,
        id = i ? `${line.id}${CUT}${i}` : line.id,
        said = asSentence(words.slice(start, end).join(' ')),
        count = partsOf(said).length
      const range =
        line.signed && signed !== undefined
          ? {
              from: Math.min(signed, line.signed.to - 1),
              to: i === cuts.length ? line.signed.to : Math.min(line.signed.to, signed + count),
            }
          : undefined
      if (range) signed = range.to
      times.set(id, { at: its.at.slice(start, end), isCut: true })
      return {
        ...line,
        id,
        words: said,
        unsure: line.unsure.filter(({ word }) => said.includes(word)),
        ...(range && { signed: range }),
      }
    })
  }

  /** How it was said, from what could be heard with it and right after it. */
  function howOf(
    voice: Theirs['voice'],
    { from, to }: { from: number; to: number },
    isAlone: boolean,
  ): How | undefined {
    const id = typeof voice === 'number' ? voice : undefined
    if (!says().how || (!isAlone && id === undefined)) return undefined
    const theirs = (at: number) => isAlone || voices.at(at - PEOPLE.soundMs, at)?.id === id,
      other = (at: number) => {
        const its = voices.at(at - PEOPLE.soundMs, at)
        return its?.id !== undefined && its.id !== id
      }
    if (voices.isRaised(from, to, id)) return 'shouting'
    if (voices.sounds('crying', from, to + PEOPLE.soundMs).some(theirs)) return 'crying'
    const laughs = voices.sounds('laughing', from, to + PEOPLE.laughsWithinMs)
    if (laughs.some((at) => at < to + PEOPLE.soundMs && theirs(at))) return 'laughing'
    if (!isAlone && laughs.some((at) => at > to && other(at))) return 'joking'
    return says().angry && voices.isAngry(from, to, id) ? 'angry' : undefined
  }

  function look(isAll = false) {
    if (isOver) return
    const is = now(),
      people = everybody(),
      only = onlyOne(),
      all = isAll || (people.length > 0 && !is.people.length),
      { upTo } = voices,
      isAlone = !people.length,
      there = new Set(is.lines.map(({ id }) => id))
    for (const id of times.keys()) if (!there.has(id)) times.delete(id)
    const decide = (line: Theirs): Theirs => {
      const its = times.get(line.id)
      if (!its || (its.isDone && !all)) return line
      const at = span(its),
        after = upTo - at.to
      if (upTo < at.from + A_WORD_MS) return line
      const who = isAlone
          ? undefined
          : its.told === undefined
            ? voices.at(at.from, at.to)
            : { id: voices.now(its.told) },
        voice = who?.id ?? (!isAlone && after > PEOPLE.settledMs ? ('someone' as const) : undefined),
        how = line.isDraft ? undefined : howOf(voice, at, isAlone)
      its.isDone = !line.isDraft && after > PEOPLE.doneMs
      return line.voice === voice && line.how === how ? line : { ...line, voice, how }
    }
    const lines = is.lines.flatMap((line): Line[] => {
        if (line.by !== 'them') return [line]
        const its = times.get(line.id),
          isCuttable =
            its &&
            !isAlone &&
            !line.isDraft &&
            !its.isCut &&
            its.told === undefined &&
            upTo - span(its).to > PEOPLE.settledMs
        if (isCuttable) its.isCut = true
        return (isCuttable && mayCut(line) ? cut(line, its) : [line]).map(decide)
      }),
      isChanged = lines.length !== is.lines.length || lines.some((one, i) => one !== is.lines[i])
    const heard = performance.now(),
      sound = (['crying', 'laughing'] satisfies SoundName[]).find(
        (name) => voices.sounds(name, heard - PEOPLE.soundShownMs, Infinity).length > 0,
      )
    if (sound) {
      clearTimeout(calms)
      calms = setTimeout(look, PEOPLE.soundShownMs)
    }
    const together = isAlone ? 0 : voices.together(upTo - PEOPLE.togetherInMs, upTo),
      isTogether =
        is.hard === 'together'
          ? together > PEOPLE.apartMs
          : !is.hard && heard > togetherAgainAt && together > PEOPLE.togetherMs
    tell({
      people,
      sound,
      cantName: voices.state === 'slow' || voices.state === 'broken' ? voices.state : undefined,
      ...(only && { who: only }),
      ...(isChanged && { lines }),
      ...(isTogether !== (is.hard === 'together') && { hard: isTogether ? ('together' as const) : undefined }),
    })
  }

  return {
    /** From here on it listens to this one. */
    hear(mic: Mic) {
      stops?.()
      stops = mic.sound(voices.take, voices.cannot)
    },
    hush: voices.hush,
    /** Their first word of it was written down just now. */
    begins(id: string) {
      times.set(id, { at: [performance.now()] })
    },
    said(id: string, at: number[] | undefined) {
      if (at?.length) times.set(id, { at })
    },
    /** All of it was the one who signs, talking, so nobody signs it to them. It waits a moment for the end of it, because somebody may have answered. */
    isMine(line: string): boolean | Promise<boolean> {
      const its = times.get(line)
      if (!its || !voices.people.some(isMe)) return false
      const { from, to } = span(its),
        isSo = () => {
          const said = voices.stretches(from, to)
          return said.length > 0 && said.every(({ id }) => isMe(id))
        }
      if (voices.upTo >= to) return isSo()
      return new Promise((done) => {
        const until = performance.now() + PEOPLE.settledMs,
          looks = setInterval(() => {
            const isSettled = isOver || voices.upTo >= to || performance.now() > until
            if (!isSettled) return
            clearInterval(looks)
            done(!isOver && voices.upTo >= to && isSo())
          }, PEOPLE.mineEveryMs)
      })
    },
    name(id: number, is: Pick<Person, 'name' | 'isMe'>) {
      voices.told(id)
      names.set(id, is)
      look(true)
    },
    same(keeps: number, goes: number) {
      voices.same(keeps, goes)
      look(true)
    },
    /** Who really said these. `undefined`: somebody who isn't there yet. All the way back, what sounds like them becomes theirs. */
    was(lines: readonly string[], id: number | undefined) {
      let is = id
      for (const line of lines) {
        const its = times.get(line)
        if (!its) continue
        const { from, to } = span(its)
        is = its.told = voices.was(line, from, to, is)
      }
      for (const one of times.values()) one.isDone = false
      look(true)
    },
    canFix: (line: string) => times.has(line),
    talked(since: number) {
      const { upTo } = voices,
        its = voices.stretches(since, upTo),
        to = its.at(-1)?.to
      return its[0] && to !== undefined ? { from: its[0].from, to, quietMs: upTo - to } : undefined
    },
    /** They said it's fine, so it isn't said again at once. */
    fine() {
      togetherAgainAt = performance.now() + PEOPLE.fineForMs
    },
    close() {
      isOver = true
      clearTimeout(calms)
      stops?.()
      voices.close()
      times.clear()
      names.clear()
    },
  }
}

/** How somebody says it. What nobody can know for sure says "maybe". */
export const HOW: Record<How, string> = {
  shouting: 'shouting',
  crying: 'crying',
  laughing: 'laughing',
  joking: 'maybe joking',
  angry: 'maybe angry',
}
