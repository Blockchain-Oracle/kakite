// What becomes of what you signed: it's kept, written out, and then whatever you meant by it happens. The same in the window and over the screen.
// It can be wrong about what you meant, so nothing is only deleted: `gone` brings your own words back.
import { newJob } from '@kakite/core/jobs'
import { asFault, type FaultCode } from '@kakite/core/faults'
import { toSend, type Sees, type Unseen } from '@kakite/core/seeing'
import { isSamePhrase, newPhrase, phrasesOf, saidPhrase } from '@kakite/core/talk/phrases'
import { bareName, MOST_PHRASE, newThing, nextOf, type Body, type Change } from '@kakite/core/things'
import { newTimer, saidTimer } from '@kakite/core/timers'
import { MOST_HOW } from '@kakite/core/ways'
import { MOST_TO_WRITE, STILL_THE_LAST_MS, type ToWrite, type Written } from '@kakite/core/writing'
import type { QueryClient } from '@tanstack/react-query'
import { theLast } from './last.ts'
import { waysNow, whileHere } from './me.ts'
import { notAgain, wishedAgain } from './often.ts'
import { toldHere, undoOf, type InFront, type ToldBack } from './memory.ts'
import { asChange, isKind, thingsNow, type Mine } from './things.ts'
import { writeIt } from './writing.ts'

const isNamed =
  <K extends 'text' | 'trick'>(kind: K, words: string) =>
  (thing: Mine): thing is Mine & { kind: K; body: Body<K> } =>
    isKind(kind)(thing) && bareName((thing.body as Body<K>).name) === bareName(words)
/** What needs no thinking, and is done at once wherever they are: a saved text or something they taught it, by its name, and a timer. */
export const isKnownHere = (all: Mine[], words: string) =>
  Boolean(saidTimer(words)) || all.some((thing) => isNamed('text', words)(thing) || isNamed('trick', words)(thing))

export type Made = {
  /** The note as it is now, or the text or way of writing they saved. */
  note: Change
  written?: Written
  /** Why there's no writing. */
  why?: FaultCode
  /** The same one, before this. */
  was?: Change
  /** The words on the screen that these take the place of. */
  old?: string
  /** They told Kakite something, so what they signed wasn't kept as a note. This is that note, deleted. */
  gone?: Change
  /** What was on their screen, when that's what it was about. The numbers of the pieces in `marks` are from here. */
  sees?: Sees
  /** They meant something there, and it couldn't be seen. */
  unseen?: Unseen
  /** They asked for something to be done, and this is it. */
  job?: string
  /** It couldn't even be begun, and `why` says what's wrong. This is the name it was asked for under: it may have arrived after all, and only the answer was lost. */
  notBegun?: string
  /** It was about the card in front of them, and this is what there is to say about it. */
  ofCard?: { says: string; /** Its words before this. */ was?: string }
  /** They told Kakite to remember or forget something, or asked how it knew. It's done. */
  told?: ToldBack
  /** They've asked for the same three times by now, so that's how they like it. */
  learned?: { line: string; undo: () => Change[] }
}
export type How = Omit<ToWrite, 'words' | 'before'>
/** Looks at what's in front of them, once it's sure that they mean something there. `picture`: its words aren't enough. */
export type Look = (how: 'words' | 'picture') => Promise<Sees | Unseen>
export type Making = {
  client: QueryClient
  save: (change: Change) => Promise<unknown>
  note: Change
  signed: string
  how?: How
  /** The note's own way to the server. What's made of it comes after it. */
  first?: Promise<unknown>
  look?: Look
  /** Something else than writing: it's asked for, and gets a name. */
  begin: (words: string, with_: { sees?: Sees; selected?: string; id: string; note: string }) => Promise<string>
  /** What it's called if it becomes a job. Tried again with the same name, it's never there twice. */
  as?: string | undefined
  /** They haven't stopped it meanwhile. */
  isWanted?: () => boolean
  /** Something went in here last that isn't a note. Then "my last one again" is about that. */
  hasLast?: boolean
  /** What's open in front of them and waits for their yes. Then "shorter" is about that. */
  card?: { id: string; words: string; change: (words: string) => Promise<unknown> } | undefined
  /** What Kakite did last and lies there. "How did you know that?" is about that. */
  front?: InFront | undefined
  /** Typed, and not signed. */
  typed?: boolean
  /** Type to ask on the Mac has no authority to write in an external box. */
  commandOnly?: boolean
  /** They drew round something, or showed a picture. Then it's about that, and nobody has to find out first. */
  isAboutScreen?: boolean
}

/** The words as they were signed go along beside what was made of them, and so does the English. */
export function withWords(
  note: Change,
  words: string,
  signed: string,
  { language, english, to = (note.body as Body<'note'>).to }: Pick<Written, 'language' | 'english' | 'to'> = {},
) {
  // Other words haven't gone anywhere yet, whatever became of the old ones.
  const { offered } = note.body as Body<'note'>
  return nextOf(note, {
    words,
    body: {
      ...(offered ? { offered } : words !== signed && { signed }),
      ...(language && { language }),
      ...(english !== undefined && { english }),
      ...(to !== undefined && { to }),
    } satisfies Body<'note'>,
  })
}
/** A letter for somebody that's still here. It waits on Home. */
export const isDraft = ({ kind, body }: Pick<Change, 'kind' | 'body'>) => {
  const { to, went } = body as Body<'note'>
  return kind === 'note' && to !== undefined && !went
}
/** It's in another app now, or with them. */
export const asWent = (note: Change, how: NonNullable<Body<'note'>['went']>['how']) =>
  nextOf(note, { body: { ...note.body, went: { at: new Date().toISOString(), how } } })
export const asDraft = (note: Change) => {
  const { went: _, ...body } = note.body as Body<'note'>
  return nextOf(note, { body })
}
/** What was in it goes too. `madeAt` stays, so it comes back to its own place. */
export const asDeleted = (note: Change) => nextOf(note, { words: '', gone: true })
/** It was meant as words after all. */
export const bringBack = (gone: Change, signed: string) => nextOf(gone, { words: signed, body: {}, gone: false })

/** How a note was before each change, the oldest first. Only while the page is open: "go back to the first one" is about just now. */
const before = new Map<string, Pick<Change, 'words' | 'body'>[]>()

/** Something else took its place, and it can be brought back. */
export const remember = ({ id, words, body }: Change) =>
  void before.set(id, [...(before.get(id) ?? []), { words, body }])

/** The same for a card's words: what stood there before them. Two of them can say the same. */
const cardBefore = new Map<string, string>(),
  ofThat = ({ id }: { id: string }, words: string) => `${id} ${words}`

/** What "shorter" is about: whatever was made or changed last on this device, if that was just now. */
function theRecent(notes: ReturnType<typeof notesIn>) {
  const last = theLast.now(),
    kept = last && notes.find(({ id }) => id === last.id),
    [newest] = notes
  const [found, at] =
    kept && (!newest || last.at >= Date.parse(newest.madeAt))
      ? [kept, last.at]
      : [newest, Date.parse(newest?.madeAt ?? '')]
  return found && Date.now() - at < STILL_THE_LAST_MS ? found : undefined
}
/** The letter that still waits: the one in front of them, or the last thing they made. */
export const theDraft = (all: Mine[], shown?: string) => {
  const notes = notesIn(all, ''),
    one = shown === undefined ? theRecent(notes) : notes.find(({ id }) => id === shown)
  return one && isDraft(one) ? asChange(one) : undefined
}
const notesIn = (all: Mine[], but: string) => all.filter(isKind('note')).filter(({ id, words }) => id !== but && words)

/** The same words saved twice are one text. */
const apart = <T extends { words: string }>(all: T[]) =>
  all.filter(({ words }, i) => all.findIndex((one) => one.words === words) === i)

/** How it was: the very first one, or the one before this. Nothing is thrown away, so they can go forward again. */
export function goBack(note: Change, toTheFirst = false): Made | undefined {
  const them = before.get(note.id) ?? [],
    to = toTheFirst ? them[0] : them.at(-1)
  if (!to) return undefined
  const next = nextOf(note, to)
  before.set(note.id, [...them, { words: note.words, body: note.body }])
  return {
    note: next,
    written: {
      is: 'change',
      words: to.words,
      name: toTheFirst ? 'The first one is back' : 'The other one is back',
      look: [],
      left: [],
    },
    was: note,
    old: note.words,
  }
}
/** More than one change: then "the first one" isn't simply the one before. */
export const hasFirst = ({ id }: Change) => (before.get(id)?.length ?? 0) > 1

/** Asks, and shows what's on their screen if that's what it's about. Nothing there is read before the first answer says so. */
async function writeSeeing(
  write: (more?: How) => Promise<Written>,
  look: Look | undefined,
  isAboutScreen = false,
): Promise<Pick<Made, 'sees' | 'unseen'> & { written: Written }> {
  let written = isAboutScreen ? undefined : await write(),
    sees: Sees | undefined
  for (const [is, how] of [
    ['look', 'words'],
    ['picture', 'picture'],
  ] as const) {
    if (written && written.is !== is) continue
    const seen: Sees | Unseen = (await look?.(how)) ?? { unseen: 'nothing' }
    // They're asked first, or they were and said no.
    if ('unseen' in seen && (seen.unseen === 'ask' || seen.unseen === 'closed'))
      return { written: written ?? { is: 'look', words: '', look: [], left: [] }, unseen: seen }
    // "Reply that I'm late" can still be written without seeing it.
    if ('unseen' in seen) {
      const without = await write({ cannotSee: true, ...(sees && { sees }) })
      return without.is === 'look' || without.is === 'picture'
        ? { written: without, unseen: seen }
        : { written: without, ...(sees && { sees }) }
    }
    sees = toSend(seen)
    written = await write({ sees })
  }
  return { written: written!, ...(sees && { sees }) }
}
/** About their screen, or something Kakite was asked. It isn't something of theirs to keep. */
const NOT_KEPT: Written['is'][] = ['saved', 'answer', 'look', 'picture', 'draw', 'which', 'clear', 'keep']

/** Stopped on the way, these are still what they wrote. Everything else is something Kakite was told to do, and then it doesn't happen. */
const IS_THEIRS: Written['is'][] = ['words', 'write']

/** Writes it out and does what they meant with it. It never fails: then the note is as it was signed, and says why. */
export async function make({
  client,
  save,
  note,
  signed,
  how,
  first,
  look,
  begin,
  as = newJob(),
  isWanted = () => true,
  hasLast = false,
  card,
  front,
  typed = false,
  isAboutScreen,
  commandOnly = false,
}: Making): Promise<Made> {
  const began = Date.now(),
    isHere = whileHere(),
    selected = how?.selected
  const all = await thingsNow(client).catch((): Mine[] => []),
    recent = theRecent(notesIn(all, note.id)),
    lastOne = recent && asChange(recent)

  // Kept on the device either way, and sent as soon as it can be. Not if they've gone meanwhile and took everything with them.
  const keep = async (...changes: Change[]) => {
    await first?.catch(() => {})
    for (const change of changes) if (isHere()) await save(change).catch(() => {})
  }
  /** Something new by itself. It's on the device before they read that it's there, whatever else is still on its way. */
  const adds = (one: Change) => {
    if (isHere()) void save(one).catch(() => {})
  }
  /** Only what they told Kakite to do. Every save takes its time, and they can stop it until the very end: then it's put back as it was. */
  const change = async (next: Change, asItWas: Partial<Change>) => {
    await first?.catch(() => {})
    if (!isWanted()) return false
    await keep(next)
    if (isWanted()) return true
    void keep(nextOf(next, asItWas))
    return false
  }
  const gone = nextOf(note, { gone: true })
  // Only the name of a saved text: it's on this device, so it's there at once, and without internet too.
  const texts = apart(all.filter(isNamed('text', signed))),
    [text] = texts
  if (text) {
    void keep(gone)
    const same = { is: 'saved' as const, look: [], left: [] }
    return {
      note,
      gone,
      written:
        texts.length > 1
          ? { ...same, words: '', which: texts.map(({ words, body: { name } }) => ({ name, words })) }
          : { ...same, words: text.words, name: text.body.name },
    }
  }

  // What they tell Kakite to remember or to forget is theirs alone: it's done here, and nobody else reads it.
  const told =
    how?.wants || selected || isAboutScreen ? undefined : toldHere(client, all, signed, { isSigned: !typed, front })
  if (told) {
    for (const one of told.changes) adds(one)
    void keep(gone)
    return { note, gone, told: told.told }
  }

  // Nobody has to think about these two either: something they taught it, by its name, and a timer that can't be anything else.
  const trick = how?.wants ? undefined : all.find(isNamed('trick', signed)),
    timer = how?.wants || selected || isAboutScreen ? undefined : saidTimer(signed)
  if (timer) {
    const started = newTimer(timer.ms, timer.name)
    adds(started)
    void keep(gone)
    return { note: started, gone }
  }
  // What they want to have ready when they're out. "This" is what's selected, or what they wrote last.
  const wanted = how?.wants || isAboutScreen ? undefined : saidPhrase(signed),
    phrase = wanted === '' ? (selected?.words.trim() ?? recent?.words) : wanted
  if (phrase && phrase.length <= MOST_PHRASE) {
    const had = phrasesOf(all.filter(isKind('phrase'))).find((one) => isSamePhrase(one.words, phrase)),
      kept = newPhrase(had?.words ?? phrase)
    if (!had) adds(kept)
    void keep(gone)
    return { note: kept, gone, ...(had && { was: kept }) }
  }
  /** What they told Kakite to do isn't a note. If it couldn't be begun, their words are still there. */
  const does = async (words: string, with_: { sees?: Sees; selected?: string } = {}): Promise<Made> => {
    // The note first: by that our server knows that both are one thing they asked for.
    await first?.catch(() => {})
    try {
      const job = await begin(words, { ...with_, id: as, note: note.id })
      void keep(gone)
      return { note, gone, job }
    } catch (error) {
      return { note, why: asFault(error).code, notBegun: as }
    }
  }
  if (trick) return does(trick.words)

  /** The third time in two weeks. It's said beside what they asked for, and one press takes it back. */
  const again = () => {
    const kept = all.map(asChange),
      line = waysNow(client).remembers && isHere() ? wishedAgain(kept, signed) : undefined
    if (!line) return {}
    adds(line)
    return {
      learned: {
        line: line.words,
        undo: () => {
          notAgain([line])
          return undoOf(all, [line])
        },
      },
    }
  }
  theLast.is(note.id, began)
  /** It wasn't a note, so the last one is still the one before it. */
  const notANote = async () => {
    theLast.isnt(note.id, lastOne?.id)
    await keep(gone)
  }
  try {
    const { words: old = '', body = {} } = recent ?? {},
      { english, language } = body as Body<'note'>,
      from = card?.words ?? english ?? old
    const { written, ...seen } = await writeSeeing(
      (more) =>
        writeIt(client, signed, {
          ...how,
          ...(from &&
            from.length <= MOST_TO_WRITE &&
            !selected && { before: { words: from, ...(language && !card && { language }) } }),
          ...more,
        }),
      look,
      isAboutScreen,
    )
    const { is, words, name = '' } = written
    const stopped = () => {
      void notANote()
      return { note, written, gone }
    }
    if (!isWanted() && !IS_THEIRS.includes(is)) return stopped()

    // A typed question can use the same jobs, confirmations and selected
    // context. It may never silently turn into dictation, including retries.
    if (is === 'more' || (commandOnly && ['words', 'write', 'change', 'back', 'last', 'saved'].includes(is))) {
      if (!isWanted()) return stopped()
      theLast.isnt(note.id, lastOne?.id)
      return does(signed, { ...(seen.sees && { sees: seen.sees }), ...(selected && { selected: selected.words }) })
    }

    if (card && (is === 'change' || is === 'back')) {
      await notANote()
      const to = is === 'back' ? cardBefore.get(ofThat(card, card.words)) : words
      if (to === undefined || !isWanted())
        return {
          note,
          written,
          gone,
          ofCard: { says: to === undefined ? 'There’s nothing before this one.' : 'Nothing changed.' },
        }
      const ofCard = await card.change(to).then(
        () => {
          cardBefore.set(ofThat(card, to), card.words)
          return { says: 'Changed. Look at it once more.', was: card.words }
        },
        (error) => ({ says: asFault(error).says }),
      )
      return { note, written, gone, ofCard, ...(is === 'change' && 'was' in ofCard && again()) }
    }
    // They may have selected just what Kakite wrote. Then it's the same note, and how it was before still belongs to it.
    if (is === 'change' && selected && selected.words !== lastOne?.words.trim()) {
      const next = withWords(note, words, signed, written)
      if (!(await change(next, { gone: true }))) return stopped()
      before.set(next.id, [{ words: selected.words, body: {} }])
      return { note: next, written, old: selected.words }
    }
    if (is === 'change' && lastOne) {
      const next = withWords(lastOne, words, recent.body.signed ?? recent.words, written)
      await notANote()
      if (!(await change(next, lastOne))) return { note, written, gone }
      remember(lastOne)
      return { note: next, written, was: lastOne, old: lastOne.words, gone, ...again() }
    }
    if (is === 'back' && lastOne) {
      await notANote()
      const back = isWanted() ? goBack(lastOne, name === 'first') : undefined
      if (back) await keep(back.note)
      return { ...(back ?? { note: lastOne, written }), gone }
    }
    if (is === 'last' && (lastOne || hasLast)) {
      void notANote()
      return { note: lastOne ?? note, written, gone }
    }
    if (NOT_KEPT.includes(is)) {
      void notANote()
      return { note, written, gone, ...seen }
    }
    if ((is === 'save' && (words || selected || lastOne)) || is === 'teach') {
      const kind = is === 'teach' ? 'voice' : 'text',
        what = words || selected?.words || lastOne!.words
      const same = all.filter(isKind(kind)).find(({ body: { name: its } }) => bareName(its) === bareName(name)),
        was = same && asChange(same)
      const kept = kind === 'voice' ? what.slice(0, MOST_HOW) : what
      const next = was
        ? nextOf(was, { words: kept })
        : newThing(kind, kept, { name: name.charAt(0).toLocaleUpperCase() + name.slice(1) })
      await notANote()
      if (!(await change(next, was ? { words: was.words } : { gone: true }))) return { note, written, gone }
      return { note: next, written, gone, ...(was && { was }) }
    }
    if (is === 'back') return { note, written }
    // There's nothing before this one, so it can't have been about that.
    if (is === 'change' || is === 'last' || is === 'save')
      return { note, written: { ...written, is: is === 'save' ? is : 'words', words: note.words } }
    if (words === note.words && written.to === undefined) return { note, written }
    const next = withWords(note, words, signed, written)
    await keep(next)
    return { note: next, written, ...seen }
  } catch (error) {
    return { note, why: asFault(error).code }
  }
}

/** The same note once more: put right, in another language, or sounding another way. `from` is what it's made from, and `signed` what they began with. */
export async function makeAgain({
  client,
  save,
  note,
  from,
  signed,
  how,
}: Omit<Making, 'first' | 'begin'> & { from: string }): Promise<Made> {
  const isHere = whileHere()
  theLast.is(note.id)
  try {
    const written = await writeIt(client, from, how),
      next = withWords(note, written.words || from, signed, written)
    if (isHere()) await save(next).catch(() => {})
    return { note: next, written }
  } catch (error) {
    return { note, why: asFault(error).code }
  }
}
