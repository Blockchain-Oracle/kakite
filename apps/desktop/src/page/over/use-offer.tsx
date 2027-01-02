// What the Mac noticed by itself, one thing at a time. What fits comes from the Mac, and if it may come now is decided in core/now.
import { enabled, HINTS, type Hint } from '@kakite/core/now/offers'
import { isToSign, pickOffered, type Offered } from '@kakite/core/now/offered'
import { Offer, whatOf, type OfferIs } from '@kakite/ui/moments/offer'
import { useOfferHistory, useSaidYesToOffers } from '@kakite/ui/use/offers'
import { useCard, useFacts } from '@kakite/ui/use/now'
import { useEngine } from '@kakite/ui/use/provider'
import { useEffect, useEffectEvent, useState } from 'react'
import type { MacOffer, Tells } from '../../contract.ts'
import { mac } from '../bridge.ts'

/** Before that nobody can have read it, so it doesn't count as one they left alone. */
const SEEN_AFTER_MS = 2_000
/** What they've pressed comes at once. The last word about it is only for when nothing else is there. */
const WHY = { ask: 'offer', rest: 'finished', declined: 'pressed', never: 'pressed', nothing: 'pressed' } as const
type One = { id: number; keys: string[]; offered: Offered; is: OfferIs }

/** `isOnCamera`: they're seen already, so there's nothing to open first. */
export function useOffer(isOnCamera: boolean) {
  const { offers } = useEngine(),
    isSigning = useFacts().hands === 'up',
    on = useSaidYesToOffers(),
    history = useOfferHistory()
  const [item, put] = useState<One>(),
    [wasSeen, setWasSeen] = useState(false)
  const receive = useEffectEvent((offer: MacOffer | null) => {
    const offered = offer && on && pickOffered(offers.history(), offer.could)
    // They've said no to it, or how it goes on from there: that stays, whatever comes up in the app meanwhile.
    put((now) => (offered ? { ...offer, offered, is: 'ask' } : now && now.is !== 'ask' ? now : undefined))
  })
  const started = useEffectEvent(({ offered, knows }: Tells['start']) => {
    if (offered) offers.note(whatOf(offered), 'used')
    else if (knows) offers.note({ kind: 'app', app: knows }, 'knows')
    // What they can only sign “yes” to waits under their picture for just that.
    put((now) => (now?.is === 'ask' && !isToSign(now.offered.kind) ? now : undefined))
  })
  useEffect(() => {
    const stops = [
      mac.hear('offer', (offer) => receive(offer)),
      mac.hear('start', (where) => started(where)),
      mac.hear('power', (locked) => {
        if (locked) put(undefined)
      }),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])
  /** The Mac only looks for what they still want to hear about. */
  const wants = HINTS.filter((kind) => on && enabled(history, kind)).join(' ')
  useEffect(() => {
    void mac.ask(
      'suggestions',
      wants.split(' ').filter((kind): kind is Hint => kind !== ''),
    )
    return () => void mac.ask('suggestions', [])
  }, [wants])
  const what = item && whatOf(item.offered),
    asks = item?.is === 'ask',
    stands = useCard(
      item && { id: `offer:${item.id}:${item.is}`, why: WHY[item.is], ...(asks && what && { offer: what }) },
    )
  // Nobody answered, or it wasn't a good moment. The last one they left alone says that it was the last.
  if (item && (stands === 'gone' || (asks && !on)))
    put(asks && wasSeen && on && !enabled(offers.history(), item.offered.kind) ? { ...item, is: 'rest' } : undefined)
  if (!item && wasSeen) setWasSeen(false)
  const isThere = stands === 'has',
    asked = isThere && asks ? item : undefined,
    note = useEffectEvent((outcome: 'shown' | 'used') => asked && offers.note(whatOf(asked.offered), outcome)),
    id = asked?.id
  useEffect(() => {
    if (id === undefined) return
    void mac.ask('offerVisible', id, true)
    const seen = setTimeout(() => {
      note('shown')
      setWasSeen(true)
    }, SEEN_AFTER_MS)
    return () => {
      clearTimeout(seen)
      void mac.ask('offerVisible', id, false)
    }
  }, [id])
  // They sign with it in front of them. That's what it was for, whatever they say.
  const isUsed = Boolean(asked && isToSign(asked.offered.kind) && isSigning)
  useEffect(() => {
    if (isUsed) note('used')
  }, [isUsed])
  if (!isThere || !item) return null
  const gone = () => put(undefined)
  return (
    <Offer
      key={`${item.id} ${item.is}`}
      {...item}
      isOnCamera={isOnCamera}
      accept={() =>
        void mac.ask('acceptOffer', item.id).then((ok) => {
          if (!ok) gone()
        })
      }
      to={(is) => put({ ...item, is })}
      gone={gone}
    />
  )
}
