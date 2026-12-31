// What they asked for while we couldn't be reached. Their words wait in `waiting.ts` and go by themselves. This remembers that something was wanted of them, in case the page is closed before that.
import { useQuery } from '@tanstack/react-query'
import { change, read, tellTabs } from './device.ts'
import { isKind, useThings } from './things.ts'
import { givenOn, isFor, type Held } from './waiting.ts'
import type { Engine } from '../engine/engine.ts'
import { useMe } from '../use/me.ts'

/** `id`: the note their words are in. */
export type Wish = { id: string; as?: string; words: string; at: string; typed?: true; owner?: string | undefined }

const NAME = 'wishes',
  WISHES = [NAME],
  MOST = 20
const list = async () => (await read<Wish[]>(NAME)) ?? []
const edit = async (engine: Engine, to: (all: Wish[]) => Wish[]) => {
  await change<Wish[]>(NAME, (all) => to(all ?? []))
  tellTabs('wishes')
  await lookAtWishes(engine)
}

export const lookAtWishes = (engine: Engine) => engine.asks.invalidateQueries({ queryKey: WISHES })
export const wish = (engine: Engine, one: Wish) =>
  edit(engine, (all) => [...all.filter(({ id }) => id !== one.id), one].slice(-MOST))
/** It went on, or they don't want it any more. */
export const wishOver = (engine: Engine, id: string) => edit(engine, (all) => all.filter((one) => one.id !== id))
export const heldWishes = (engine: Engine): Held => ({
  owners: async () => (await list()).map(({ owner }) => owner),
  passOn: (from, to) => edit(engine, (all) => givenOn(all, from, to)),
  forget: (whose) => edit(engine, (all) => all.filter((one) => !whose(one))),
})

/** This page still shows them itself, right where they were asked for. */
const shown = new Set<string>()
export function showsWish(engine: Engine, id: string) {
  shown.add(id)
  void lookAtWishes(engine)
  return () => {
    shown.delete(id)
    void lookAtWishes(engine)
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
