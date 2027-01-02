// With what people wrote in front of them: “The one from Maya”, “Maya”, “The second one”. And with one of them open, “Back” and “Stop”.
import { saidToCard } from '../cards/card.ts'
import { saidToJob } from '../kept/job.ts'
import { saidWhich } from '../kept/file.ts'
import { bareName } from '../kept/thing.ts'
import type { Thread } from './thread.ts'
import { whoIn } from './who-wrote.ts'

const LETTER = '(?:one|e?mail|message|letter|answer)',
  /** Said before the name, and it changes nothing. */
  ASKS =
    /^(?:(?:please|now|ok|okay|then) )*(?:(?:open|show(?: me)?|read(?: me)?|see|take|answer|what does|what did) )?/,
  FROM = new RegExp(`^(?:the )?(?:${LETTER} )?(?:from|by) `),
  AFTER = new RegExp(`(?: (?:${LETTER}|first|now|please|write|wrote|say|said|want))+$`)
/** All the names that mean this person: whole, and each part of it that's long enough to be one. */
export const namesOf = (name: string) => {
  const bare = bareName(name.split('@')[0]!),
    parts = bare.split(' ').filter((part) => part.length > 1)
  return [bare, ...parts].flatMap((one) => [one, `${one}s`])
}

/** `isOpen`: one of them lies open. Then only a name by itself could be their answer to it, so it has to be said that it's the one from somebody. */
export function letterCalled(said: string, all: readonly Thread[], isOpen = false): number | undefined {
  const at = isOpen ? undefined : saidWhich(said, all.length)
  if (at !== undefined) return at - 1
  const asked = bareName(said).replace(ASKS, ''),
    its = asked.replace(FROM, ''),
    who = its.replace(AFTER, '')
  if (!who || (isOpen && its === asked && who === its)) return undefined
  const found = all.flatMap((thread, i) => (namesOf(whoIn(thread)).includes(who) ? [i] : []))
  return found.length === 1 ? found[0] : undefined
}

/** With a pile of them, one in front: on to the next, or this one is dealt with. */
export function movesPile(said: string): 'next' | 'done' | undefined {
  const bare = bareName(said)
  return NEXT.test(bare) ? 'next' : DONE.test(bare) ? 'done' : undefined
}
const NEXT = /^(?:the )?next(?: one| person)?(?: please)?$|^skip(?: (?:it|this(?: one)?))?$/,
  DONE = /^(?:im |i am |this (?:one )?is |its )?done(?: with (?:it|this(?: one)?|that))?$/

/** Somebody was just answered, and it goes out in a moment: “Stop”, “Undo”, “Don't send it”. A bare “No” is what they say to whoever is in front now. */
export const takesBack = (said: string) =>
  saidToJob(said) === 'undo' ||
  (saidToCard(said, true) === 'back' && !/^(?:please )?no(?: please)?$/.test(bareName(said)))

const BACK = /^(?:go )?back(?: to (?:the )?(?:list|others))?$|^(?:show me )?(?:the )?others$/,
  CLOSE = /^(?:stop|close|cancel|never mind|nevermind)$/
/** Whatever else they say with it open is for whoever wrote it. So “No” is an answer, and never a way out. */
export function leavesLetter(said: string): 'back' | 'close' | undefined {
  const bare = bareName(said)
  return BACK.test(bare) ? 'back' : CLOSE.test(bare) ? 'close' : undefined
}
