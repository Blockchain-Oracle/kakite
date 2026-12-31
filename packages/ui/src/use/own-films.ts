import { useWays } from './me.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** The same, for something that's only there when it can be. */
export function useIsOnFilm(words: string) {
  const engine = useEngine()
  const { signer } = useWays()
  useStore(engine.ownFilms.films)
  return engine.ownFilms.hasAll(words, signer)
}
