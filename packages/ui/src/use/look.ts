// How Kakite looks on this device, for whoever draws something by it.
import { look, lookNow } from '../engine/look.ts'
import { useStore } from './store.ts'

export const useLook = () => useStore({ ...look, now: lookNow })
