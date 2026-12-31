// Only on the device that saw the signing. A closed tab can come back to a
// question. It can never come back to a running yes or a running countdown.
import { asFault } from '@kakite/core/faults'
import type { Card } from '@kakite/core/cards'
import { disputes, replayRange, type Dispute } from '@kakite/core/signing/disputes'
import type { Clip } from '@kakite/core/signing/film'
import { useMemo } from 'react'
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { change, read, tellTabs } from './device.ts'
import { personNow, whenLeft, whileHere } from './me.ts'
import { askLeft, lookAtLeft, readClip } from './signing.ts'
import { givenOn, whoNow, type Held } from './waiting.ts'

export type Choice = Dispute & { film: Blob; range?: { start: number; end: number } | undefined }
export type Original = { words: string; clips: Clip[] }
type Review = {
  owner: string
  id: string
  print: string
  changedAt: string
  body: string
  pending?: Original[]
  choices?: Choice[]
}
const KEY = 'letter-reviews'
const LIST = [KEY]
const all = async () => (await read<Review[]>(KEY)) ?? []
const matches = (one: Review, card: Card) =>
  one.id === card.id &&
  one.print === card.print &&
  one.changedAt === card.changedAt &&
  !card.forgotten &&
  card.stands !== 'gone' &&
  card.stands !== 'left'
export const refreshReviews = (client: QueryClient) => client.invalidateQueries({ queryKey: LIST })
export function useReviews(owner?: string) {
  const { data } = useQuery({ queryKey: LIST, queryFn: all, networkMode: 'always', staleTime: Infinity })
  return useMemo(() => {
    const index = new Map<string, Review>()
    for (const row of data ?? []) if (row.owner === owner) index.set(row.id, row)
    return (card: Card) => {
      const row = index.get(card.id)
      return row && matches(row, card) ? row.choices?.[0] : undefined
    }
  }, [data, owner])
}

async function edit(client: QueryClient, apply: (rows: Review[]) => Review[]) {
  let result: Review[] = []
  await change<Review[]>(KEY, (rows) => {
    result = apply(rows ?? [])
    return result
  })
  client.setQueryData(LIST, result)
  tellTabs('reviews')
}
export const heldReviews = (client: QueryClient): Held => ({
  owners: async () => (await all()).map((row) => row.owner),
  passOn: (from, to) => edit(client, (rows) => givenOn(rows, from, to)),
  forget: (whose) => edit(client, (rows) => rows.filter((r) => !whose(r))),
})

export async function queueReview(client: QueryClient, card: Card, originals: Promise<Original[]>) {
  const stillHere = whileHere(),
    before = personNow(client)?.id
  const pending = await originals,
    owner = whoNow(before)
  if (!owner || owner !== personNow(client)?.id || !pending.length || !stillHere()) return
  const { id, print, words: body, changedAt } = card
  await edit(client, (rows) =>
    !stillHere() || rows.some((r) => r.id === id) ? rows : [...rows, { id, owner, print, body, changedAt, pending }],
  )
}

const reading = new WeakMap<Clip, Promise<Awaited<ReturnType<typeof readClip>>>>()
/** All recipients of the same sign share the same careful reading. Its id
 * survives a page reload, so an interrupted request is still the same job. */
export function carefulReading(client: QueryClient, clip: Clip, gone?: AbortSignal) {
  const before = reading.get(clip)
  if (before) return before
  const result = readClip(client, clip, { careful: true, gone })
  reading.set(clip, result)
  void result.catch(() => reading.delete(clip))
  return result
}

type Batch = Map<string, ReturnType<typeof carefulReading>>
async function inspect(client: QueryClient, review: Review, gone: AbortSignal, batch: Batch) {
  const pending = review.pending ?? []
  if (!pending.length) return []
  // Each card has its own copy after IndexedDB structured cloning.
  // Share the reading by original clip id across that batch of recipients.
  const needed = pending.flatMap((p) => p.clips).filter((c) => !batch.has(c.id))
  if (needed.length && (await askLeft(client)).left < needed.reduce((sum, c) => sum + c.seconds, 0)) return []
  const choices: Choice[] = []
  for (const { words, clips } of pending) {
    gone.throwIfAborted()
    const readings = await Promise.all(
      clips.map((clip) => {
        const known = batch.get(clip.id)
        if (known) return known
        const answer = carefulReading(client, clip, gone)
        batch.set(clip.id, answer)
        void answer.catch(() => batch.delete(clip.id))
        return answer
      }),
    )
    if (readings.some((r) => !r.words.trim())) continue
    for (const d of disputes(words, readings.map((r) => r.words).join(' '), review.body)) {
      const candidates = readings.filter((r) => r.words.toLowerCase().includes(d.other.toLowerCase()))
      const source = readings.length === 1 ? readings[0] : candidates.length === 1 ? candidates[0] : undefined
      if (!source || choices.some((c) => c.from < d.from + d.first.length && c.from + c.first.length > d.from)) continue
      choices.push({ ...d, film: source.film, range: replayRange(source.segments, d.other, source.seconds) })
    }
  }
  return choices.toSorted((a, b) => a.from - b.from)
}
const running = new Set<string>()
const MAX_RETRIES = 2,
  RETRY_MS = 5_000
const serialized = <T>(id: string, work: () => Promise<T>, signal?: AbortSignal): Promise<T> =>
  navigator.locks ? (navigator.locks.request(KEY + id, signal ? { signal } : {}, work) as Promise<T>) : work()
export async function resumeReviews(client: QueryClient, cards: Record<string, Card>) {
  const owner = personNow(client)?.id
  if (!owner) return
  const rows = client.getQueryData<Review[]>(LIST)?.filter((r) => r.owner === owner) ?? []
  const stillHere = whileHere()
  const stale = rows.filter((row) => {
    const card = cards[row.id]
    // Absence in a second tab's partial snapshot says nothing about deletion.
    return card && !matches(row, card) && (card.forgotten || card.stands === 'gone' || card.changedAt >= row.changedAt)
  })
  for (const row of stale)
    await serialized(row.id, () =>
      edit(client, (list) =>
        list.filter(
          (r) => r.id !== row.id || r.owner !== row.owner || r.print !== row.print || r.changedAt !== row.changedAt,
        ),
      ),
    )
  const batch: Batch = new Map()
  for (const row of rows) {
    if (
      !stillHere() ||
      !navigator.onLine ||
      !row.pending ||
      !cards[row.id] ||
      !matches(row, cards[row.id]!) ||
      running.has(row.id)
    )
      continue
    running.add(row.id)
    const controller = new AbortController(),
      stop = whenLeft(() => controller.abort())
    const same = (r: Review) => r.owner === owner && r.id === row.id && r.print === row.print && !!r.pending
    const check = async () => {
      if (!(await all()).some(same) || !stillHere()) return
      let choices: Choice[] = []
      for (let attempt = 0; ; attempt++) {
        try {
          choices = await inspect(client, row, controller.signal, batch)
          break
        } catch (error) {
          if (!stillHere() || !navigator.onLine) return
          if (!asFault(error).again || attempt >= MAX_RETRIES) break
          await new Promise((resolve) => setTimeout(resolve, RETRY_MS * (attempt + 1)))
          if (!stillHere() || !(await all()).some(same)) return
        }
      }
      if (!stillHere() || !navigator.onLine) return
      await edit(client, (list) =>
        list.flatMap((r) =>
          !same(r)
            ? [r]
            : choices.length
              ? [{ id: r.id, owner, print: r.print, body: r.body, changedAt: r.changedAt, choices }]
              : [],
        ),
      )
    }
    try {
      await serialized(row.id, check)
    } finally {
      running.delete(row.id)
      stop()
      if (stillHere()) void lookAtLeft(client)
    }
  }
}

/** Claim the exact displayed question before any edit. A concurrent choice
 * of the original spelling changes neither the print nor the attempt. */
export const sameChoice = (a: Dispute | undefined, b: Dispute) =>
  a?.from === b.from && a.first === b.first && a.other === b.other && a.whole === b.whole
export function answerReview(
  client: QueryClient,
  card: Card,
  expected: Dispute,
  replace?: () => Promise<Card | undefined>,
  signal?: AbortSignal,
) {
  const owner = personNow(client)?.id,
    stillHere = whileHere()
  const ours = (r: Review) =>
    !signal?.aborted && r.owner === owner && matches(r, card) && sameChoice(r.choices?.[0], expected)
  return serialized(
    card.id,
    async () => {
      if (!(await all()).some(ours) || !stillHere()) return false
      const next = replace ? await replace() : card
      if (!next || !stillHere()) return false
      let applied = false
      await edit(client, (rows) =>
        rows.flatMap((r) => {
          if (!ours(r) || !stillHere()) return [r]
          applied = true
          const rest = r.choices!.slice(1)
          if (!rest.length) return []
          const shift = next.words.length - r.body.length
          return [
            {
              ...r,
              id: next.id,
              print: next.print,
              body: next.words,
              changedAt: next.changedAt,
              choices: rest.map((d) => ({ ...d, from: d.from + shift })),
            },
          ]
        }),
      )
      return applied && stillHere()
    },
    signal,
  )
}
