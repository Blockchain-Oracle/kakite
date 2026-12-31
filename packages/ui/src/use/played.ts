// What somebody plays out loud, for whoever shows it.
import { here } from '../data/played.ts'
import { useStore } from './store.ts'

export const usePlayed = () => useStore(here)
