// Every way one text was put since it was there: yours, shorter, kinder. Only while the page is open: "the first one" is about just now.
import { nextOf, type Change } from '@kakite/core/kept/thing'

type Text = Pick<Change, 'words' | 'body'>
export type Version = Text & { /** What's different about it, in a word. */ name: string }
export type Versions = {
  /** Theirs first, the newest last. */ all: readonly Version[]
  /** The one that stands there now. */ at: number
}

const YOURS = 'Yours',
  NO_NAME = 'Changed'
/** Theirs, and the last three. More don't stand beside each other at the notch. */
const MOST_BESIDE_YOURS = 3

const kept = new Map<string, Versions>()
const textOf = ({ words, body }: Text): Text => ({ words, body })

/** There's more than one of it, so there's something to pick from. */
export const versionsOf = ({ id }: Pick<Change, 'id'>) => kept.get(id)

/** `next` took the place of `was`. Another one of the same name takes that one's place too: "shorter" twice is one version. */
export function addVersion(was: Text, next: Change, name = NO_NAME) {
  const had = kept.get(next.id) ?? { all: [{ name: YOURS, ...textOf(was) }], at: 0 },
    // They may have put a word right in it meanwhile.
    asItStands = had.all.map((one, i) => (i === had.at ? { ...one, ...textOf(was) } : one)),
    [yours, ...others] = asItStands
  const all = [
    yours!,
    ...others.filter((one) => one.name !== name).slice(1 - MOST_BESIDE_YOURS),
    { name, ...textOf(next) },
  ]
  kept.set(next.id, { all, at: all.length - 1 })
}

/** The same text, put the way it was in that version. Nothing is thrown away, so they can go back and forth. */
export function turnTo(note: Change, at: number): Change | undefined {
  const had = kept.get(note.id),
    version = had?.all[at]
  if (!had || !version || at === had.at) return undefined
  kept.set(note.id, { ...had, at })
  return nextOf(note, textOf(version))
}
