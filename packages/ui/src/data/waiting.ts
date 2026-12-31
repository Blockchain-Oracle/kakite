// What hasn't reached the server yet. It's on the device the moment it's made, so closing the page or losing the internet loses nothing.
import type { FaultCode } from '@kakite/core/faults'
import type { Change } from '@kakite/core/things'
import { change as changeOnDevice, read, tellTabs } from './device.ts'

const NAME = 'waiting'

/** `owner` is who was signed in when it was made: nobody else sees it, and it's never sent as somebody else's. `stuck` is why the server won't take it. */
export type Waiting = { change: Change; owner?: string; stuck?: FaultCode }

/** Two accounts became one: what still waited here for the one that ended is the other one's now. Something that began before, like a talk that goes on, still comes with the old number, so it's remembered for as long as this page is open. */
const isNow = new Map<string, string>()
export const whoNow = (owner: string | undefined) => (owner && isNow.get(owner)) ?? owner
export const passedOn = (from: string, to: string) => {
  isNow.set(from, to)
}
/** Everything of `from` in a list, for `to`. */
export const givenOn = <T extends { owner?: string | undefined }>(all: T[], from: string, to: string) =>
  all.map((one) => (one.owner === from ? { ...one, owner: to } : one))

export type Owned = { owner?: string | undefined }
/** What a guest made belongs to whoever is at this device. */
export const isFor =
  (person: string | undefined) =>
  ({ owner }: Owned) =>
    !owner || owner === person
/** Only what's theirs by name. */
export const isOnly =
  (person: string) =>
  ({ owner }: Owned) =>
    owner === person
/** Something that lies on this device and nowhere else, by whose it is. */
export type Held = {
  owners: () => Promise<(string | undefined)[]>
  passOn: (from: string, to: string) => Promise<unknown>
  forget: (whose: (one: Owned) => boolean) => Promise<unknown>
}

const all = async () => (await read<Waiting[]>(NAME)) ?? []

async function edit(to: (list: Waiting[]) => Waiting[]) {
  const kept = await changeOnDevice<Waiting[]>(NAME, (list) => to(list ?? []))
  tellTabs('waiting')
  return kept
}

export const waiting = {
  all,
  /** A second change to the same thing takes the first one's place. Says whether it's really on the device. */
  add: (change: Change, by?: string) =>
    edit((list) => {
      const owner = whoNow(by)
      const there = list.find((one) => one.change.id === change.id)
      // Made without knowing about the one that waits: an answer that came late. The same as the server does then: both stay, and nothing is deleted unseen.
      if (there && !change.saw.includes(there.change.mark))
        return change.gone
          ? list
          : [...list, { change: { ...change, id: change.mark, saw: [] }, ...(owner && { owner }) }]
      return [...list.filter((one) => one !== there), { change, ...(owner && { owner }) }]
    }),
  sent: (marks: string[]) => edit((list) => list.filter((one) => !marks.includes(one.change.mark))),
  stick: (mark: string, stuck: FaultCode) =>
    edit((list) => list.map((one) => (one.change.mark === mark ? { ...one, stuck } : one))),
  owners: async () => (await all()).map(({ owner }) => owner),
  passOn: (from: string, to: string) => edit((list) => givenOn(list, from, to)),
  forget: (whose: (one: Owned) => boolean) => edit((list) => list.filter((one) => !whose(one))),
}
