// What came by itself while they weren't there, and when that's told: once, on one of their devices, as soon as somebody's there and has their hands free.
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { newsNow, type News } from '@kakite/core/kept/missed'
import { asSeen, isRoutine, routineOf } from '@kakite/core/kept/routine'
import { dueAt, isDueKind } from '@kakite/core/kept/due'
import { dueId, hasCall } from '@kakite/core/now/wants'
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../engine/device.ts'
import { useClock } from './clock.ts'
import { useCard, useFacts, useTurns } from './now.ts'
import { useEngine } from './provider.tsx'
import { useSave, useThings } from './things.ts'

const LOOKS_MS = 60_000
export type Came = News<Mine>

/** `isBusy`: something of theirs stands where it would come. `tells` gets it once, and from then on they've seen it. */
export function useCameAgain(isBusy: boolean, tells: (news: Came) => void) {
  const { things, jobOf } = useThings(),
    { first } = useEngine(),
    facts = useFacts(),
    save = useSave(),
    isUnseen = things.some((one) => isRoutine(one) && routineOf(one).ran !== routineOf(one).seen),
    now = useClock(isUnseen ? LOOKS_MS : undefined),
    /** These are told together with the others, so they don't come up alone. Each with its time: "In 10 minutes" it comes again. */
    [along, setAlong] = useState<string[]>([])
  useTurns()
  const nameOf = (one: Mine) => dueId({ id: one.id, at: (isDueKind(one) ? dueAt(one, now) : undefined) ?? 0 }),
    news = isUnseen
      ? newsNow(things, jobOf, {
          now: Math.max(now, facts.at),
          isAside: (one) => !along.includes(nameOf(one)) && first.stands(nameOf(one)) === 'gone',
        })
      : undefined,
    // On a Mac that's the notch, which is over everything.
    mayTell = device().over?.isHere !== false && !isBusy && facts.there !== false && !facts.talk && !hasCall(facts),
    id =
      news &&
      `again:${(news.is === 'missed' ? news.all : [news]).map(({ job }) => job.id).join()}:${news.is === 'missed'}`,
    stands = useCard(id && mayTell ? { id, why: 'finished' } : undefined)
  const reminders = news?.is === 'missed' ? news.reminders.map(nameOf) : []
  if (reminders.some((name) => !along.includes(name))) setAlong([...new Set([...along, ...reminders])])
  // One that isn't known there yet can't be put aside there, so it's the ones that are.
  const known = (facts.due ?? [])
      .map(dueId)
      .filter((name) => along.includes(name))
      .join(' '),
    told = useEffectEvent(() => {
      if (!news) return
      tells(news)
      for (const { one } of news.is === 'missed' ? news.all : [news]) void save(asSeen(asChange(one))).catch(() => {})
    })
  useEffect(() => {
    for (const name of known.split(' ')) if (name) first.done(name)
  }, [known, first])
  useEffect(() => {
    if (stands === 'has') told()
  }, [stands])
}
