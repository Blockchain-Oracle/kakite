import { keptTurns } from '@app/core/kept/store'
import { useStored } from './use-stored'

/** Everything they signed, newest first. */
export const useKeptTurns = () => useStored(keptTurns)
