// The films for one letter. Each sentence is asked for once, however often it's watched.
import type { Call } from '../signing/ask'
import { agreementFilms } from '../constants/agreements'
import { pageFilms } from '../constants/signed-pages'
import { LETTERS, letterFilm } from '../constants/reading'
import { filmOf } from './api'
import { linesOf } from './sentences'

const READY_MADE = linesOf(LETTERS.en).map(({ signed }) => signed)
const AGREED = new Map<string, string>([...agreementFilms, ...pageFilms].map(({ text, film }) => [text, film]))

export type Shelf = ReturnType<typeof openShelf>

export function openShelf({ base = '' }: Pick<Call, 'base'> = {}) {
  const films = new Map<string, Promise<string>>()
  let stop = new AbortController()

  const film = (text: string) => {
    const known = films.get(text)
    if (known) return known
    const agreed = AGREED.get(text)
    if (agreed) return Promise.resolve(agreed)
    const piece = READY_MADE.indexOf(text)
    if (piece >= 0) return Promise.resolve(`${base}${letterFilm(piece)}`)
    const { signal } = stop
    const asked = filmOf(text, { base, signal }).then((blob) => URL.createObjectURL(blob))
    films.set(text, asked)
    // One that failed can be asked for again.
    asked.catch(() => films.get(text) === asked && films.delete(text))
    return asked
  }

  return {
    film,
    prepare: (texts: string[]) => void Promise.allSettled(texts.map(film)),
    clear: () => {
      stop.abort()
      stop = new AbortController()
      for (const asked of films.values()) void asked.then(URL.revokeObjectURL, () => {})
      films.clear()
    },
  }
}
