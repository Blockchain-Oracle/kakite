// Somebody they're waiting for has written. Told once, on one of their devices, as soon as somebody's there and has their hands free.
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { asTold, isLookout, lookoutOf, newsIn, type Came } from '@kakite/core/kept/lookout'
import { useEffect, useEffectEvent } from 'react'
import { useMayTell } from './may-tell.ts'
import { useCard, useTurns } from './now.ts'
import { useSave, useThings } from './things.ts'

export type Wrote = { one: Mine; came: Came }

/** `isBusy`: something of theirs stands where it would come. `tells` gets it once. */
export function useSomebodyWrote(isBusy: boolean, tells: (news: Wrote) => void) {
  const { things } = useThings(),
    save = useSave(),
    mayTell = useMayTell(isBusy)
  useTurns()
  const [news] = things
      .filter(isLookout)
      .flatMap((one): Wrote[] => {
        const came = newsIn(lookoutOf(one))
        return came ? [{ one, came }] : []
      })
      .toSorted((a, b) => Date.parse(a.came.when) - Date.parse(b.came.when)),
    id = news && `wrote:${news.one.id}:${news.came.last}`,
    stands = useCard(id && mayTell ? { id, why: 'finished' } : undefined)
  const told = useEffectEvent(() => {
    if (!news) return
    tells(news)
    void save(asTold(asChange(news.one))).catch(() => {})
  })
  useEffect(() => {
    if (stands === 'has') told()
  }, [stands])
}
