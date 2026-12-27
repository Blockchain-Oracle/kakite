// What a morning says: who wrote, who waits, what's on, and what they said they'd do.
import type { Language } from '../i18n/index.ts'
import { waitingWords } from '../i18n/waiting.ts'
import type { Line } from '../memory/contract.ts'
import type { Planned, WaitingLetter } from './contract.ts'

const once = (names: readonly string[]) => [...new Set(names)]
const waitsFor = (letters: readonly WaitingLetter[]) => letters.filter(({ wants }) => wants !== null)

/** One line for all of it. Somebody who wrote twice is still one person. */
export function headlineOf(letters: readonly WaitingLetter[] | undefined, planned: readonly Planned[], language: Language): string | undefined {
  const words = waitingWords(language)
  if (letters?.length) return words.headline(once(letters.map(({ who }) => who)), once(waitsFor(letters).map(({ who }) => who)))
  return planned.length > 0 ? words.day(planned.length) : undefined
}

const clock = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' })
const timeAloud = (time: string) => clock.format(new Date(`2000-01-01T${time}:00`)).replace(':00', '').replaceAll(/\s/g, ' ')
const asSentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`)

type Morning = { letters?: readonly WaitingLetter[]; planned: readonly Planned[]; promises: readonly Line[] }

/** The same in English sentences, for whoever signs it to them. Those nobody waits for are only counted. */
export const aloud = ({ letters, planned, promises }: Morning) =>
  [
    ...(letters?.length ? [headlineOf(letters, [], 'en') ?? ''] : []),
    ...waitsFor(letters ?? []).flatMap(({ says, wants }) => (wants && wants !== says ? [says, wants] : [says])),
    ...planned.map(({ title, time }) => (time ? `Today at ${timeAloud(time)} you have ${title}` : `All day today: ${title}`)),
    ...promises.map(({ text }) => `You said you would do this: ${text}`),
  ]
    .map(asSentence)
    .join(' ')
