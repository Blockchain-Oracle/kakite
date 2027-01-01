// What goes on beside what they do now: beside the notch, and in the tray on Home. And what of it comes in front by itself.
import { besideIs, besideNow, isSameBeside, liesBeside, NOTHING_BESIDE } from '@kakite/core/kept/beside'
import { madeNow } from '@kakite/core/kept/made'
import { useMayTell } from '@kakite/ui/use/may-tell'
import { useCard } from '@kakite/ui/use/now'
import { useThings } from '@kakite/ui/use/things'
import { useEffect, useEffectEvent, useState } from 'react'

/** It hops where it lies first, so they see where it comes from. */
const HOPS_MS = 620

type Its = {
  /** What was asked for here. */ begun: string[]
  /** It lies in another app in front of them already. */ isThere?: (job: string) => boolean
  /** The one they look at. */ front: string | undefined
  /** Nothing stands here. The camera alone doesn't count. */ isFree: boolean
  /** Nothing may come now. */ isBusy?: boolean
  /** It lies there with its name, and they see it. */ isInSight?: boolean
  show: (job: string) => void
}
export function useBeside({ begun, isThere, front, isFree, isBusy = false, isInSight, show }: Its) {
  const { jobOf, files } = useThings(),
    [had, setHad] = useState(NOTHING_BESIDE)
  const ids = new Set(begun.map((id) => jobOf(id)?.id)),
    all = [...ids].flatMap((id) => {
      const job = id === undefined || isThere?.(id) ? undefined : jobOf(id)
      return job ? [{ id: job.id, job, is: besideIs(job, madeNow(job, files)?.is) }] : []
    }),
    now = besideNow(had, all, { front, isFree, ...(isInSight && { isInSight }) })
  if (!isSameBeside(now, had)) setHad(now)
  const [next] = now.comes,
    its = all.find(({ id }) => id === next)?.job,
    mayTell = useMayTell(!isFree || isBusy, isInSight),
    stands = useCard(its && mayTell ? { id: `back:${its.id}:${its.stoodAt}`, why: 'finished' } : undefined),
    comes = useEffectEvent(() => next && show(next))
  useEffect(() => {
    if (stands !== 'has') return
    const timer = setTimeout(comes, HOPS_MS)
    return () => clearTimeout(timer)
  }, [stands])
  return liesBeside(all, now).map((one) => ({ ...one, isNews: now.news.includes(one.id) }))
}
