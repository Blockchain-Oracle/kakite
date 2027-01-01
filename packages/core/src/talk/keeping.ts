// The talk on the page, turned into the one that's kept. By itself, because our server and the Library only need what comes out of it.
import { KEPT, lettersIn, YOU, type KeptLine, type KeptPerson, type KeptTalk } from '../kept/talk.ts'
import { ME, nameOf, saidBy, SOMEONE } from './people.ts'
import { saidUpTo } from './steer.ts'
import type { Line, TalkNow, Yours } from './talk.ts'

/** Somebody has a name, and is in no number that was heard. */
const NAMED_FROM = 1_000

const piece = (its: string | undefined, i: number) => its?.slice(i * KEPT.mostSaid, (i + 1) * KEPT.mostSaid)
/** A sentence that's longer than one can be is several of them. */
function inPieces({ words, english, theirs, ...line }: KeptLine): KeptLine[] {
  const many = Math.max(1, ...[words, english, theirs].map((its) => Math.ceil((its?.length ?? 0) / KEPT.mostSaid)))
  return Array.from({ length: many }, (_, i) => {
    const [en, th] = [piece(english, i), piece(theirs, i)]
    return {
      ...line,
      ...(i && { id: `${line.id} ${i + 1}` }),
      words: piece(words, i)!,
      ...(en && { english: en }),
      ...(th && { theirs: th }),
    }
  })
}

/** What they heard of it. Stopped in the middle, the rest of it was never said, and nobody agreed to it. In another language nobody knows where that is in the English. */
function heardOf({ words, theirs, isCut, upTo }: Yours): Pick<KeptLine, 'words' | 'theirs' | 'cut'> | undefined {
  if (!isCut) return { words, ...(theirs && { theirs }) }
  const its = saidUpTo(theirs ?? words, upTo)
  return its ? { ...(theirs ? { words, theirs: `${its}…` } : { words: `${its}…` }), cut: true } : undefined
}
/** A talk, as it stands on the page, the way it's kept. What nobody has heard or read isn't part of it. */
export function keptFrom(
  now: Pick<TalkNow, 'lines' | 'people' | 'who'>,
  its: Pick<KeptTalk, 'where' | 'app' | 'ended'>,
): KeptTalk {
  const people: KeptPerson[] = []
  const add = (one: KeptPerson) => {
    if (!people.some(({ id }) => id === one.id)) people.push(one)
    return one.id
  }
  /** The only one of them has the first number. */
  const ALONE = 1
  function whose(line: Extract<TalkNow['lines'][number], { by: 'them' }>) {
    const by = saidBy(now, line)
    // With several of them, somebody who typed without saying who isn't taken for the first one.
    if (!by) return line.voice === 'someone' || now.people.length > 1 ? undefined : add({ id: ALONE })
    if (by.person)
      return by.person.isMe ? YOU : add({ id: by.person.n, ...(by.person.name && { name: by.person.name }) })
    if (by.name === SOMEONE) return undefined
    if (by.name === ME) return YOU
    // From before they went to another page and came back: then only the name is left.
    const known = now.people.find((one) => nameOf(one) === by.name)
    if (known) return known.isMe ? YOU : add({ id: known.n, ...(known.name && { name: known.name }) })
    const n = /^Person (\d+)$/.exec(by.name)?.[1]
    return n
      ? add({ id: Number(n) })
      : (people.find(({ name }) => name === by.name)?.id ??
          add({ id: NAMED_FROM + people.length, name: by.name.slice(0, KEPT.mostName) }))
  }
  const all = now.lines.flatMap((one): KeptLine[] => {
      const { at, words } = one,
        id = one.id.startsWith(BEFORE) ? one.id.slice(BEFORE.length) : one.id
      // The hello and "Excuse me" are Kakite's own words, and nothing that was talked about.
      if (!words.trim() || one.isUnkept || (one.by === 'you' && (one.isHello || one.loud))) return []
      const lost = one.lost && { lost: one.lost }
      if (one.by === 'you') {
        const said = one.is === 'said' || one.is === 'read' ? heardOf(one) : undefined
        return said ? inPieces({ id, at, who: YOU, ...said, ...lost }) : []
      }
      const who = whose(one),
        unsure = one.unsure.map(({ word }) => word.slice(0, KEPT.mostName)).slice(0, KEPT.mostUnsure)
      return inPieces({
        id,
        at,
        ...(who !== undefined && { who }),
        words,
        ...(one.english && { english: one.english }),
        ...lost,
        ...(one.how && { how: one.how }),
        ...(unsure.length > 0 && { unsure }),
      })
    }),
    lines = all.slice(-KEPT.mostLines)
  // Longer than half a day, and it begins later. It says so.
  let room = KEPT.mostInAll,
    from = lines.length
  while (from > 0 && room >= lettersIn(lines[from - 1]!)) {
    from -= 1
    room -= lettersIn(lines[from]!)
  }
  return {
    ...its,
    people: people.slice(0, KEPT.mostPeople),
    lines: lines.slice(from),
    ...(all.length > lines.length - from && { isCut: true as const }),
  }
}
/** In front of its name, so it's never taken for one that somebody says there now. */
const BEFORE = 'before ',
  asBefore = (id: string) => (id.startsWith(BEFORE) ? id : `${BEFORE}${id}`)
/** It was said before this window had the talk. */
export const isBefore = (id: string) => id.startsWith(BEFORE)
/** What was said so far, for another window that goes on with it. What's only half said is said again there. */
export const saidSoFar = (lines: readonly Line[]) =>
  lines.flatMap((one): Line[] =>
    one.isUnkept
      ? []
      : one.by === 'them'
        ? one.isDraft
          ? []
          : ([
              { ...one, id: asBefore(one.id), why: undefined, signed: undefined, ...(one.lost && { isLooked: true }) },
            ] as Line[])
        : one.is === 'said' || one.is === 'read'
          ? [{ ...one, id: asBefore(one.id), why: undefined } as Line]
          : [],
  )
/** The other way round: the talk goes on in another window, or after the page was loaded again. */
export const goesOnWith = (talk: KeptTalk): Line[] =>
  talk.lines.map(({ id: name, at, who, words, english, theirs, how, unsure = [], lost, cut }): Line => {
    const id = asBefore(name)
    // Only what was said of it is left, so all of that was said.
    if (who === YOU && cut) {
      const its = (theirs ?? words).replace(/…$/, '')
      return {
        by: 'you',
        id,
        at,
        words: theirs ? words : its,
        is: 'said',
        isCut: true,
        upTo: its.length,
        ...(theirs && { theirs: its }),
        ...(lost && { lost, isLooked: true }),
      }
    }
    return who === YOU
      ? {
          by: 'you',
          id,
          at,
          words,
          is: 'said',
          upTo: 0,
          ...(theirs && { theirs }),
          ...(lost && { lost, isLooked: true }),
        }
      : {
          by: 'them',
          id,
          at,
          words,
          isDraft: false,
          unsure: unsure.map((word) => ({ word })),
          name: who === undefined ? SOMEONE : (talk.people.find((one) => one.id === who)?.name ?? `Person ${who}`),
          ...(english && { english }),
          ...(how && { how }),
          ...(lost && { lost, isLooked: true }),
        }
  })

/** The others know that it's kept: the voice said just that, to its end and loud enough, or it stands on the page they came in by. */
export const wereTold = ({ lines }: Pick<TalkNow, 'lines'>, where: KeptTalk['where']) =>
  where === 'link' ||
  lines.some((one) => one.by === 'you' && one.tellsKept && one.is === 'said' && !one.isCut && !one.isUnheard)
