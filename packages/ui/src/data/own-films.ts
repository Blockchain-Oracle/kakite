// The films of what Kakite says itself. They came with the app, so they cost nothing, and they're there when the internet isn't.
import { FAULTS } from '@kakite/core/faults'
import { BEFOREHAND, nameOfFilm, OWN_FILMS, OWN_LIST, type OwnFilms } from '@kakite/core/signing/own'
import { filmOpener } from '@kakite/core/signing/tape'
import { partsOf } from '@kakite/core/signing/to-sign'
import { USUAL_WAYS, type Signer } from '@kakite/core/ways'
import { useSyncExternalStore } from 'react'
import { useWays } from '../use/me.ts'

const FETCHED_WITHIN_MS = 15_000
let films: OwnFilms = {},
  asked: Promise<void> | undefined
const hearing = new Set<() => void>()
const listen = (hear: () => void) => {
  hearing.add(hear)
  return () => void hearing.delete(hear)
}
/** The ones that have to be here before something goes wrong. */
const here = new Map<string, Blob>()

async function fetchFilm(name: string) {
  const got = await fetch(`${OWN_FILMS}/${name}.mp4`, { signal: AbortSignal.timeout(FETCHED_WITHIN_MS) })
  if (!got.ok) throw new Error(`own film ${got.status}`)
  return got.blob()
}
/** Whoever they chose. When that one never signed it, the usual one did. */
const nameFor = (signs: string, signer: Signer) =>
  [signer, USUAL_WAYS.signer].map((who) => nameOfFilm(signs, who)).find((name) => films[name])

/** Which there are, and the ones for when nothing can be fetched. Asked again after it couldn't. */
export function bringOwnFilms(signer: Signer) {
  asked ??= fetch(OWN_LIST, { signal: AbortSignal.timeout(FETCHED_WITHIN_MS) })
    .then(async (got) => {
      films = got.ok ? ((await got.json()) as OwnFilms) : {}
      for (const hear of hearing) hear()
    })
    .catch(() => {
      asked = undefined
    })
  return asked.then(async () => {
    if (Object.keys(films).length) await filmOpener().catch(() => {})
    for (const { signs } of BEFOREHAND.flatMap((code) => partsOf(FAULTS[code].says))) {
      const name = nameFor(signs, signer)
      // One after another: this is never what somebody waits for.
      if (name && !here.has(name))
        await fetchFilm(name).then(
          (film) => {
            here.set(name, film)
          },
          () => {},
        )
    }
  })
}
/** The film of this sentence, when there is one. */
export function ownFilm(signs: string, signer: Signer): (() => Promise<Blob>) | undefined {
  const name = nameFor(signs, signer)
  return name ? async () => here.get(name) ?? fetchFilm(name) : undefined
}
/** All of it can be signed from films, so it costs nothing and begins at once. */
export const isOnFilm = (words: string, signer: Signer) => {
  const parts = partsOf(words)
  return parts.length > 0 && parts.every(({ signs }) => ownFilm(signs, signer))
}
/** The same, for something that's only there when it can be. */
export function useIsOnFilm(words: string) {
  const { signer } = useWays()
  return useSyncExternalStore(
    listen,
    () => isOnFilm(words, signer),
    () => false,
  )
}
