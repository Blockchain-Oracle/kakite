// What they asked Kakite to do. It's done on our server, so it goes on with this page closed. Only what has to happen on this very device is done here.
import { Cannot, type Ability, type Did } from '@kakite/core/abilities'
import { asFault, Fault } from '@kakite/core/faults'
import { newJob, type Job, type ToJobs } from '@kakite/core/jobs'
import type { Sees } from '@kakite/core/seeing'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { ask } from './ask.ts'
import { somebody } from './me.ts'
import { lookAgain, putNews, useThings } from './things.ts'
import { device } from './this-device.ts'

/** A browser's page is a device of its own, for as long as it's open. */
let page: string | undefined
const thisDevice = async () => (await device().does?.id()) ?? (page ??= crypto.randomUUID())

/** What they do with a job, and how it stands then. */
export async function toJobs(client: QueryClient, asked: ToJobs): Promise<Job | undefined> {
  const person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  try {
    const { jobs } = await ask<{ jobs: Job[] }>('/api/jobs', { method: 'POST', as: person.id, body: asked })
    putNews(client, person.id, { jobs })
    return jobs[0]
  } catch (error) {
    if (['job-over', 'not-yours'].includes(asFault(error).code)) await lookAgain(client)
    throw asFault(error)
  }
}
export function useToJobs() { const client = useQueryClient(); return (asked: ToJobs) => toJobs(client, asked) }

/** Asks for something to be done, and gives back its name. When the answer got lost, it's asked once more: the same name is the same job. */
export async function begin(client: QueryClient, words: string, { sees, selected, about, signed }: { sees?: Sees | undefined; selected?: string | undefined; about?: string | undefined; signed?: boolean } = {}): Promise<string> {
  const id = newJob(), asked: ToJobs = { do: 'ask', id, words, device: await thisDevice(), can: Object.keys(device().does?.with ?? {}) as Ability[], zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(sees && { sees }), ...(selected && { selected }), ...(about && { about }), ...(signed && { signed }) }
  await toJobs(client, asked).catch((error) => { if (asFault(error).code !== 'cant-reach-us') throw error; return toJobs(client, asked) })
  return id
}

/** Two pages of one device hear of the same job. Our server lets the first one do it. */
const taken = new Set<string>()
async function doHere(client: QueryClient, { id, wants }: Job) {
  if (!wants || taken.has(`${id} ${wants.call}`) || wants.device !== (await thisDevice())) return
  taken.add(`${id} ${wants.call}`)
  const does = device().does?.with[wants.does] as ((what: unknown) => Promise<Did>) | undefined
  if (!does || !(await toJobs(client, { do: 'begin', id, call: wants.call }).then(() => true, () => false))) return
  const did = await does(wants.with).then((how) => ({ worked: true, ...how }), (error: unknown) => ({ worked: false, said: error instanceof Cannot ? error.message : 'It didn’t work on this computer.' }))
  await toJobs(client, { do: 'did', id, call: wants.call, ...did }).catch(() => {})
}
/** For as long as Kakite is open here. */
export function useDoesHere() {
  const client = useQueryClient(), wanted = useThings().jobs.filter(({ wants }) => wants)
  useEffect(() => { for (const job of wanted) void doHere(client, job) })
}
