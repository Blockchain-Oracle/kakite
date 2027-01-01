// Something may come to them by itself now: they're there, and nobody is talking with them. On a Mac that's only the notch, which is over everything.
import { hasCall } from '@kakite/core/now/wants'
import { device } from '../engine/device.ts'
import { useFacts } from './now.ts'

/** `isBusy`: something of theirs stands where it would come. `isHere`: this is the place for it. */
export function useMayTell(isBusy: boolean, isHere = device().over?.isHere !== false) {
  const facts = useFacts()
  return isHere && !isBusy && facts.there !== false && !facts.talk && !hasCall(facts)
}
