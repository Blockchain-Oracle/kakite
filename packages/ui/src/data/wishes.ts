// What they asked for while we couldn't be reached. Their words wait in `waiting.ts` and go by themselves. This remembers that something was wanted of them, in case the page is closed before that.
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { change, read, tellTabs } from './device.ts'
import { useMe } from './me.ts'
import { isKind, useThings } from './things.ts'
import { givenOn, isFor, type Held } from './waiting.ts'

/** `id`: the note their words are in. */
export type Wish = { id: string; as?: string; words: string; at: string; typed?: true; owner?: string | undefined }

const NAME = 'wishes',
  WISHES = [NAME],
  MOST = 20
const list = async () => (await read<Wish[]>(NAME)) ?? []
const edit = async (client: QueryClient, to: (all: Wish[]) => Wish[]) => {
  await change<Wish[]>(NAME, (all) => to(all ?? []))
  tellTabs('wishes')
  await lookAtWishes(client)
}

export const lookAtWishes = (client: QueryClient) => client.invalidateQueries({ queryKey: WISHES })
export const wish = (client: QueryClient, one: Wish) =>
  edit(client, (all) => [...all.filter(({ id }) => id !== one.id), one].slice(-MOST))
/** It went on, or they don't want it any more. */
export const wishOver = (client: QueryClient, id: string) => edit(client, (all) => all.filter((one) => one.id !== id))
export const heldWishes = (client: QueryClient): Held => ({
  owners: async () => (await list()).map(({ owner }) => owner),
  passOn: (from, to) => edit(client, (all) => givenOn(all, from, to)),
  forget: (whose) => edit(client, (all) => all.filter((one) => !whose(one))),
})

/** This page still shows them itself, right where they were asked for. */
const shown = new Set<string>()
export function showsWish(client: QueryClient, id: string) {
  shown.add(id)
  void lookAtWishes(client)
  return () => {
    shown.delete(id)
    void lookAtWishes(client)
  }
}

/** Those that can go on by now: their words arrived, and nobody has changed or deleted them since. */
export function useWishes() {
  const person = useMe().data?.person?.id,
    { things } = useThings()
  const all =
    useQuery({
      queryKey: WISHES,
      queryFn: async () => (await list()).filter(({ id }) => !shown.has(id)),
      networkMode: 'always',
      staleTime: Infinity,
    }).data ?? []
  return all.filter(isFor(person)).flatMap((one) => {
    const note = things
      .filter(isKind('note'))
      .find(({ id, words, waiting }) => id === one.id && words === one.words && !waiting)
    return note ? [{ ...one, note }] : []
  })
}
