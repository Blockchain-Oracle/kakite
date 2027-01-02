// "Sign me the letter from Harbor Garages." Which of what came is theirs, which one is meant, and what's said when there's none.
import { z } from 'zod'
import { saidWhich } from '../kept/file.ts'
import { bareName } from '../kept/thing.ts'
import { listed } from '../listed.ts'
import { FromWhom } from './papers.ts'
import type { Message, Thread } from './thread.ts'
import { askedIn } from './what-they-ask.ts'
import { namesOf } from './which-letter.ts'
import { lastOf } from './who-wrote.ts'

/** Everything in one of their mailboxes that this one person, or this one company, wrote in. */
export const ToLetters = z.strictObject({ do: z.literal('letters'), at: z.uuid(), of: FromWhom })
export type ToLetters = z.infer<typeof ToLetters>

/* ---------- what lies there ---------- */

const isBy =
  (of: FromWhom) =>
  ({ by, isMine }: Message) =>
    !isMine &&
    ('name' in of
      ? namesOf(by.name).includes(bareName(of.name))
      : by.address !== undefined && of.addresses.includes(by.address.toLowerCase()))

/** One conversation up to the last thing they wrote in it, whatever was said after that. */
function asLetter(thread: Thread, of: FromWhom): Thread | undefined {
  const { said } = thread,
    last = said.findLastIndex(isBy(of)),
    // Gmail finds a name in an address as well. Then it's whoever wrote last.
    at = last < 0 ? said.findLastIndex(({ isMine }) => !isMine) : last,
    its = said[at]
  if (!its) return undefined
  const { isMachine, ...words } = its
  // Mail of that kind lies together when it's only called the same, so the ones before are other letters.
  return isMachine ? { ...thread, said: [words], isNotice: true } : { ...thread, said: said.slice(0, at + 1) }
}
/** The newest first. */
export const lettersBy = (all: readonly Thread[], of: FromWhom): Thread[] =>
  all
    .flatMap((thread) => asLetter(thread, of) ?? [])
    .toSorted((a, b) => Date.parse(lastOf(b).at) - Date.parse(lastOf(a).at))

/* ---------- which one ---------- */

/** So many lie beside each other. An older one is found by what it's about. */
export const MOST_BESIDE = 3
const SHORT = 40
export const aboutIn = (thread: Thread) =>
  thread.about ?? askedIn(lastOf(thread).words.replaceAll(/\s+/g, ' ').trim(), SHORT)

const ABOUT =
  /^(?:(?:open|show me|sign me|take|read) )?(?:the )?(?:(?:one|letter|e?mail) )?(?:(?:about|on|with|called|for) )?(?:the )?/
/** "The second one", "the rent", "the one about the gates". */
export function letterAbout(said: string, all: readonly Thread[]): number | undefined {
  const at = saidWhich(said, Math.min(all.length, MOST_BESIDE))
  if (at !== undefined) return at - 1
  const asked = bareName(said).replace(ABOUT, ''),
    words = asked.split(' ').filter(Boolean),
    found = all.flatMap((thread, i) => {
      const there = ` ${bareName(aboutIn(thread))} `
      return words.length && words.every((word) => there.includes(` ${word} `)) ? [i] : []
    })
  return found.length === 1 ? found[0] : undefined
}

/* ---------- what's said ---------- */

/** The word they have for it themselves. */
const wordFor = (asked: string) => (/\bletters?\b/i.test(asked) ? 'letter' : 'email')
export const saysWhichLetter = (asked: string, by: string) => `Which ${wordFor(asked)} from ${by}?`
/** `isSure`: everything there was looked through. */
export const saysNoLetter = (asked: string, by: string, places: readonly string[], isSure: boolean) =>
  isSure
    ? `There’s no ${wordFor(asked)} from ${by} in your ${listed([...new Set(places)])}.`
    : `I found no ${wordFor(asked)} from ${by}.`
