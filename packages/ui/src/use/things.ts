import { isGoing, type ToCards } from '@kakite/core/cards/card'
import type { ToTone } from '@kakite/core/cards/tone'
import { usable } from '@kakite/core/apps/app'
import { asFault, Fault } from '@kakite/core/faults'
import { isWorking } from '@kakite/core/kept/job'
import { isKind, recordsOf } from '@kakite/core/kept/kept'
import { type Change, type Kind, type Place } from '@kakite/core/kept/thing'
import { logoOf } from '@kakite/core/sentence/which'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { device } from '../engine/device.ts'
import { LOOK_ANYWAY_MS, LOOK_NOW_MS, LOOK_SOON_MS, ownerOf } from '../engine/kept/things.ts'
import { isFor } from '../engine/kept/waiting.ts'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'
import { useReviews } from './reviews.ts'

export function useWaiting() {
  const engine = useEngine()
  const person = useMe().data?.person?.id
  const { data } = useQuery(engine.things.waits)
  return useMemo(() => (data ?? []).filter(isFor(person)), [data, person])
}

export function useThings() {
  const engine = useEngine()
  const me = useMe()
  const person = me.data?.person?.id
  const kept = useQuery({
    ...engine.things.theirs(person),
    refetchInterval: ({ state }) =>
      Object.values(state.data?.cards ?? {}).some(isGoing)
        ? LOOK_NOW_MS
        : Object.values(state.data?.jobs ?? {}).some(isWorking)
          ? LOOK_SOON_MS
          : LOOK_ANYWAY_MS,
  })
  const waiting = useWaiting()
  const reviews = useReviews(person)
  const fresh = !me.error && !kept.error
  const records = useMemo(() => recordsOf(kept.data, waiting, reviews, fresh), [kept.data, waiting, reviews, fresh])
  return {
    ...records,
    records,
    loading: me.isPending || (Boolean(person) && kept.isPending),
    fault: me.error && !me.data ? asFault(me.error) : kept.error && !kept.data ? asFault(kept.error) : undefined,
    // Hydration can briefly restore an empty guest before the account's
    // first read. Treat that as a snapshot, not an arrival notification.
    checked: Boolean(person && kept.data && !me.isFetching && !kept.isFetching),
    returning: (kept.data?.n ?? 0) > 0,
    stale: (me.isRefetchError || kept.isRefetchError) && Boolean(me.data),
    retry: async () => {
      const received = await me.refetch()
      if (person && received.data?.person?.id === person) await kept.refetch()
    },
  }
}

/** What they do with a card, and how it stands then. It needs our server: nothing is sent later without them knowing. */
export function useToCards() {
  const engine = useEngine(),
    person = useMe().data?.person?.id
  return async (asked: ToCards) => {
    if (!person) throw new Fault('who-is-this')
    // What's pressed on this computer is only pressed while somebody is at it.
    if (asked.do === 'yes') device().presses?.isHere()
    return engine.things.toCards(person, asked)
  }
}
/** What waits on a card, said warmer or shorter. */
export function useInOtherWords() {
  const engine = useEngine(),
    person = useMe().data?.person?.id
  return async (asked: ToTone) => {
    if (!person) throw new Fault('who-is-this')
    return engine.things.inOtherWords(person, asked)
  }
}
/** The app somebody is written to in, as far as a rule knows it. Its picture stands beside their face. */
export function useLogoOf(at: readonly Place[] | undefined) {
  const { apps } = useThings()
  return logoOf(
    at,
    apps.filter(usable).map(({ app, name }) => ({ id: app, name })),
    device().presses !== undefined,
  )
}
/** Only one kind of them: the notes, the names, the saved texts. */
export function useKind<K extends Kind>(kind: K) {
  const { things, remembered, ...rest } = useThings()
  return { things: [...things, ...remembered].filter(isKind(kind)), ...rest }
}
export function useSave() {
  const engine = useEngine(),
    owner = ownerOf(useMe().data?.person)
  return (change: Change) => engine.things.save(change, owner)
}
