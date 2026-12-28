// What hasn't reached the server yet. It's on the device the moment it's made, so closing the page or losing the internet loses nothing.
import type { FaultCode } from '@kakite/core/faults'
import type { Change } from '@kakite/core/things'
import { change as changeOnDevice, read, tellTabs } from './device.ts'

const NAME = 'waiting'

/** `owner` is who was signed in when it was made: nobody else sees it, and it's never sent as somebody else's. `stuck` is why the server won't take it. */
export type Waiting = { change: Change; owner?: string; stuck?: FaultCode }

/** What a guest made belongs to whoever is at this device. */
export const isFor = (person: string | undefined) => ({ owner }: Waiting) => !owner || owner === person

const all = async () => (await read<Waiting[]>(NAME)) ?? []

async function edit(to: (list: Waiting[]) => Waiting[]) {
  const kept = await changeOnDevice<Waiting[]>(NAME, (list) => to(list ?? []))
  tellTabs('waiting')
  return kept
}

export const waiting = {
  all,
  /** A second change to the same thing takes the first one's place. Says whether it's really on the device. */
  add: (change: Change, owner?: string) => edit((list) => [...list.filter((one) => one.change.id !== change.id), { change, ...(owner && { owner }) }]),
  sent: (marks: string[]) => edit((list) => list.filter((one) => !marks.includes(one.change.mark))),
  stick: (mark: string, stuck: FaultCode) => edit((list) => list.map((one) => (one.change.mark === mark ? { ...one, stuck } : one))),
  /** Only this person's. Somebody else's still waits for them. */
  forget: (person?: string) => edit((list) => list.filter((one) => !isFor(person)(one))),
}
