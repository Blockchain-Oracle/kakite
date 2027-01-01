// A talk that's kept every time is written down while it goes on. Only on this device, and only for whoever it belongs to.
import type { Change } from '@kakite/core/kept/thing'
import { change, read } from '../on-device.ts'
import { givenOn, whoNow, type Owned } from './waiting.ts'

/** `owner`: as with everything that waits here, a guest's belongs to whoever is at this device. `code`: it came by this link, and may go on in another window. `isSaved`: it's in the Library by now, and this only remembers which one it is. */
export type Draft = { owner?: string | undefined; thing: Change; code?: string | undefined; isSaved?: true }
/** By its name in the Library. */
type Drafts = Record<string, Draft>
const NAME = 'kakite-talk-drafts'

export const drafts = {
  all: async () => (await read<Drafts>(NAME)) ?? {},
  owners: async () => Object.values(await drafts.all()).map(({ owner }) => owner),
  put: (draft: Draft) =>
    change<Drafts>(NAME, (all = {}) => ({ ...all, [draft.thing.id]: { ...draft, owner: whoNow(draft.owner) } })),
  passOn: (from: string, to: string) =>
    change<Drafts>(NAME, (all = {}) =>
      Object.fromEntries(givenOn(Object.values(all), from, to).map((one) => [one.thing.id, one])),
    ),
  forget: (whose: (one: Owned) => boolean) =>
    change<Drafts>(NAME, (all = {}) => Object.fromEntries(Object.entries(all).filter(([, one]) => !whose(one)))),
  drop: (...ids: string[]) =>
    change<Drafts>(NAME, (all = {}) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)))),
}
