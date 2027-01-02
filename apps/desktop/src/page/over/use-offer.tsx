// What the Mac noticed by itself, one thing at a time. What fits comes from the Mac, and if it may come now is decided in core/now.
import { isCalendar } from '@kakite/core/day/event'
import { enabled, HINTS, isRead, type Hint } from '@kakite/core/now/offers'
import { isToSign, pickOffered, type Offered } from '@kakite/core/now/offered'
import { MarksTip, Offer, whatOf, type OfferIs } from '@kakite/ui/moments/offer'
import { putsInto } from '@kakite/ui/use/calendar'
import { useMe } from '@kakite/ui/use/me'
import { useOfferHistory, useSaidYesToOffers } from '@kakite/ui/use/offers'
import { useCard, useFacts } from '@kakite/ui/use/now'
import { useEngine } from '@kakite/ui/use/provider'
import { useThings } from '@kakite/ui/use/things'
import { useEffect, useEffectEvent, useState } from 'react'
import type { MacOffer, Tells } from '../../contract.ts'
import { mac } from '../bridge.ts'

/** Before that nobody can have read it, so it doesn't count as one they left alone. */
const SEEN_AFTER_MS = 2_000
/** What they've pressed comes at once. The last word about it is only for when nothing else is there. */
const WHY = { ask: 'offer', rest: 'finished', declined: 'pressed', never: 'pressed', nothing: 'pressed' } as const
type One = { id: number; keys: string[]; offered: Offered; is: OfferIs }

/** `isOnCamera`: they're seen already, so there's nothing to open first. `does`: they've said yes to something the page can do by itself. */
export function useOffer(isOnCamera: boolean, does: (offered: Offered) => void) {
  const { offers } = useEngine(),
    { apps, jobs } = useThings(),
    { data: me } = useMe(),
    /** Without one there's nowhere to put a day. */ calendar = me?.person && putsInto(apps, me.person)[0]?.app,
    isSigning = useFacts().hands === 'up',
    on = useSaidYesToOffers(),
    history = useOfferHistory()
  const [item, put] = useState<One>(),
    [wasSeen, setWasSeen] = useState(false)
  /** It went in already, maybe on another day. */
  const isIn = (offered: Offered) =>
    offered.kind === 'date' &&
    jobs.some(
      ({ puts, steps }) =>
        puts &&
        'start' in puts &&
        puts.start === offered.start &&
        puts.title === offered.title &&
        steps.some(({ stands }) => stands === 'done'),
    )
  const receive = useEffectEvent((offer: MacOffer | null) => {
    const could = offer?.could.flatMap((one): Offered[] =>
        isIn(one)
          ? []
          : one.kind === 'date'
            ? [{ ...one, ...(calendar && isCalendar(calendar) && { calendar }) }]
            : [one],
      ),
      offered = could && on && pickOffered(offers.history(), could)
    // They've said no to it, or how it goes on from there: that stays, whatever comes up in the app meanwhile.
    put((now) => (offer && offered ? { ...offer, offered, is: 'ask' } : now && now.is !== 'ask' ? now : undefined))
  })
  const started = useEffectEvent(({ offered, knows, selected, peek }: Tells['start']) => {
    if (offered) offers.note(whatOf(offered), 'used')
    else if (knows) offers.note({ kind: 'app', app: knows }, 'knows')
    // Whoever has done it once doesn't need the tip any more.
    if (selected && !peek && enabled(offers.history(), 'marked')) offers.note({ kind: 'marked' }, 'used')
    // What they can only sign “yes” to waits under their picture for just that.
    put((now) => (now?.is === 'ask' && isRead(now.offered.kind) ? now : undefined))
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
  const /** Without it there's nothing to fill in. */ isKnown = Boolean(me?.person?.name || me?.person?.email),
    /** The Mac only looks for what they still want to hear about. */ wants = HINTS.filter(
      (kind) => on && enabled(history, kind) && (kind !== 'date' || calendar) && (kind !== 'form' || isKnown),
    ).join(' ')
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
  if (item && (stands === 'gone' || (asks && !on))) {
    const { kind: its } = item.offered,
      isLast = asks && wasSeen && on && its !== 'marked' && !enabled(offers.history(), its)
    put(isLast ? { ...item, is: 'rest' } : undefined)
  }
  if (!item && wasSeen) setWasSeen(false)
  const isThere = stands === 'has',
    asked = isThere && asks ? item : undefined,
    note = useEffectEvent((outcome: 'shown' | 'used') => asked && offers.note(whatOf(asked.offered), outcome)),
    id = asked?.id,
    kind = asked?.offered.kind
  useEffect(() => {
    if (id === undefined || !kind) return
    void mac.ask('offerVisible', id, kind, true)
    const seen = setTimeout(() => {
      note('shown')
      setWasSeen(true)
    }, SEEN_AFTER_MS)
    return () => {
      clearTimeout(seen)
      void mac.ask('offerVisible', id, kind, false)
    }
  }, [id, kind])
  // They sign with it in front of them. That's what it was for, whatever they say.
  const isUsed = Boolean(asked && isToSign(asked.offered.kind) && isSigning)
  useEffect(() => {
    if (isUsed) note('used')
  }, [isUsed])
  if (!isThere || !item) return null
  const gone = () => put(undefined),
    { offered: its } = item
  if (its.kind === 'marked') return <MarksTip key={item.id} keys={item.keys} gone={gone} />
  return (
    <Offer
      key={`${item.id} ${item.is}`}
      {...item}
      offered={its}
      isOnCamera={isOnCamera}
      accept={() => {
        if (!isToSign(item.offered.kind)) {
          note('used')
          gone()
          return does(item.offered)
        }
        void mac.ask('acceptOffer', item.id).then((ok) => {
          if (!ok) gone()
        })
      }}
      to={(is) => put({ ...item, is })}
      gone={gone}
    />
  )
}
