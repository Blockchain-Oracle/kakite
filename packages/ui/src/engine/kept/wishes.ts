// What they asked for while we couldn't be reached. Their words wait in `waiting.ts` and go by themselves. This remembers that something was wanted of them, in case the page is closed before that.
import { change, read, tellTabs } from '../on-device.ts'
import { givenOn, type Held } from './waiting.ts'
import type { Engine } from '../engine.ts'

/** `id`: the note their words are in. */
export type Wish = { id: string; as?: string; words: string; at: string; typed?: true; owner?: string | undefined }

const NAME = 'wishes',
  WISHES = [NAME],
  MOST = 20
const list = async () => (await read<Wish[]>(NAME)) ?? []

export function newWishes(engine: Engine) {
  const edit = async (to: (all: Wish[]) => Wish[]) => {
    await change<Wish[]>(NAME, (all) => to(all ?? []))
    tellTabs('wishes')
    await lookAtWishes()
  }

  const lookAtWishes = () => engine.asks.invalidateQueries({ queryKey: WISHES })
  const wish = (one: Wish) => edit((all) => [...all.filter(({ id }) => id !== one.id), one].slice(-MOST))
  /** It went on, or they don't want it any more. */
  const wishOver = (id: string) => edit((all) => all.filter((one) => one.id !== id))
  const heldWishes = (): Held => ({
    owners: async () => (await list()).map(({ owner }) => owner),
    passOn: (from, to) => edit((all) => givenOn(all, from, to)),
    forget: (whose) => edit((all) => all.filter((one) => !whose(one))),
  })

  /** This page still shows them itself, right where they were asked for. */
  const shown = new Set<string>()
  function showsWish(id: string) {
    shown.add(id)
    void lookAtWishes()
    return () => {
      shown.delete(id)
      void lookAtWishes()
    }
  }

  const question = () => ({
    queryKey: WISHES,
    queryFn: async () => (await list()).filter(({ id }) => !shown.has(id)),
    networkMode: 'always' as const,
    staleTime: Infinity,
  })

  return { look: lookAtWishes, add: wish, over: wishOver, held: heldWishes, shows: showsWish, question }
}
