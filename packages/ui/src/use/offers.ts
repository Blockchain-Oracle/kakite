import { enabled } from '@kakite/core/now/offers'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** A hint inside Kakite may come up. Only a "no" stops it. */
export const useSuggestions = () => useStore(useEngine().offers.may) !== 'no'
/** They said yes themselves, so it may also look which app is in front of them. */
export const useSaidYesToOffers = () => useStore(useEngine().offers.may) === 'yes'
export const useOfferHistory = () => useStore(useEngine().offers.counted)
/** Whether they still want this kind, here or in another window. */
export const useMayOffer = (kind: Parameters<typeof enabled>[1]) => enabled(useOfferHistory(), kind)
