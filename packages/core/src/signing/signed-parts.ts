// What was signed in one turn, sentence by sentence: the words the line brought, and a film of whatever it didn't.
import type { Clip, Film } from './film.ts'
import { LONGEST_FILM_S } from './numbers.ts'

export type Sentence = {
  from: number
  to?: number
  words?: string
  /** The film of this one, and of those after it that belong to it. */ clip?: Promise<Clip>
  live?: { end: (to: number) => void; words: Promise<string> }
}
/** From one time the camera went on until it went off. "I wasn't done" starts another. */
export type Part = { film: Pick<Film, 'clip' | 'stop'>; sentences: Sentence[] }

const together = (words: (string | undefined)[]) => words.filter(Boolean).join(' ')
export const wordsIn = (parts: Part[]) => together(parts.flatMap((one) => one.sentences.map(({ words }) => words)))

/** Its words, once all of them are there. Nothing, when the line didn't bring one of them. */
export const allWordsOf = ({ sentences }: Part) =>
  Promise.allSettled(sentences.map((one) => one.live?.words)).then(() =>
    sentences.some((one) => one.words === undefined) ? undefined : together(sentences.map((one) => one.words)),
  )

/** Whatever the line didn't bring: each stretch of it as one film, cut once. */
function stretchesOf({ film, sentences }: Part) {
  const all: Sentence[][] = []
  sentences.forEach((one, i) => {
    if (one.words !== undefined) return
    const last = all.at(-1)
    if (last && sentences[i - 1] === last.at(-1) && !one.clip && one.to! - last[0]!.from < LONGEST_FILM_S * 1_000)
      last.push(one)
    else all.push([one])
  })
  return all.map((some) => ({ some, clip: (some[0]!.clip ??= film.clip(some[0]!.from, some.at(-1)!.to!)) }))
}

/** All of it in the order it was signed: words where there are some, and films of the rest. */
export async function restOf(part: Part) {
  const all: (string | Clip)[] = [],
    films = new Map(stretchesOf(part).map(({ some, clip }) => [some[0], clip]))
  for (const one of part.sentences) {
    if (one.words) all.push(one.words)
    const clip = films.get(one)
    if (clip) all.push(await clip)
  }
  return all
}

/** All of it as films, to be read once more by the careful one. */
export const filmsOf = (parts: Part[]) =>
  Promise.all(
    parts
      .filter((one) => one.sentences.length)
      .map(({ film, sentences }) => film.clip(sentences[0]!.from, sentences.at(-1)!.to ?? performance.now())),
  )
