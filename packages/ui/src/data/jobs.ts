// What they asked Kakite to do. It's done on our server, so it goes on with this page closed. Only what has to happen on this very device is done here.
import { Cannot, type Ability, type Did, type With } from '@kakite/core/abilities'
import { asFault, Fault } from '@kakite/core/faults'
import { newJob, type AppExample, type Job, type ToJobs } from '@kakite/core/jobs'
import type { Ended, Next, Presses } from '@kakite/core/pressing'
import type { Sees } from '@kakite/core/seeing'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { ask } from './ask.ts'
import { asTheyHaveIt } from './files.ts'
import { personNow, somebody, whileHere } from './me.ts'
import { workInApp } from './pressing.ts'
import { lookAgain, putNews, toCardsOf, useThings, type MyCard } from './things.ts'
import { device } from './this-device.ts'

/** A browser's page is a device of its own, for as long as it's open. */
let page: string | undefined
const thisDevice = async () => (await device().does?.id()) ?? (page ??= crypto.randomUUID())

const canDo = (): Ability[] => {
  const { does, presses } = device()
  return [...(Object.keys(does?.with ?? {}) as Ability[]), ...(presses ? ['use' as const] : [])]
}

/** What they do with a job, and how it stands then. */
export async function toJobs(client: QueryClient, asked: ToJobs, owner?: string): Promise<Job | undefined> {
  const here = whileHere(),
    person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  if (!here() || (owner && person.id !== owner)) throw new Fault('somebody-else')
  try {
    const { jobs } = await ask<{ jobs: Job[] }>('/api/jobs', { method: 'POST', as: person.id, body: asked })
    if (!here() || personNow(client)?.id !== person.id) throw new Fault('somebody-else')
    putNews(client, person.id, { jobs })
    return jobs[0]
  } catch (error) {
    if (['job-over', 'not-yours'].includes(asFault(error).code)) await lookAgain(client)
    throw asFault(error)
  }
}
export function useToJobs() {
  const client = useQueryClient()
  return (asked: ToJobs) => toJobs(client, asked)
}

/** Asks for something to be done, and gives back its name. When the answer got lost, it's asked once more: the same name is the same job. */
export async function begin(
  client: QueryClient,
  words: string,
  {
    id: previous,
    note,
    example,
    sees,
    selected,
    about,
    file,
    signed,
    typed,
    picked,
    to,
    seen,
  }: {
    id?: string
    note?: string
    example?: AppExample
    sees?: Sees | undefined
    selected?: string | undefined
    about?: string | undefined
    /** The one in front of them. */ file?: string | undefined
    signed?: boolean
    /** What's in the box in front of them by now, because Kakite put it there. */ typed?: string | undefined
    /** An answer they picked, that has to be written there first, and who it's to. */ picked?: string | undefined
    to?: string | undefined
    /** How much of the last answer they'd seen signed, when they stopped that. */ seen?: number | undefined
  } = {},
  attempt?: { id: string; owner: string },
): Promise<string> {
  const person = file && (await somebody(client)),
    its = person ? await asTheyHaveIt(client, file, person.id) : file
  const id = attempt?.id ?? previous ?? newJob(),
    asked: ToJobs = {
      do: 'ask',
      id,
      words,
      ...(note && { note }),
      ...(example && { example }),
      device: await thisDevice(),
      can: canDo(),
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(sees && { sees }),
      ...(selected && { selected }),
      ...(about && { about }),
      ...(its && { file: its }),
      ...(signed && { signed }),
      ...(typed && { typed }),
      ...(picked && { picked }),
      ...(to && { to }),
      ...(seen !== undefined && { seen }),
    }
  await device()
    .does?.keepPlace(id)
    .catch(() => {})
  await toJobs(client, asked, attempt?.owner).catch((error) => {
    if (asFault(error).code !== 'cant-reach-us') throw error
    return toJobs(client, asked, attempt?.owner)
  })
  return id
}

const OPENS = new Set<Ability>(['open', 'use'])
/** Two pages of one device hear of the same job. Our server lets the first one do it. */
const taken = new Set<string>()
async function doHere(client: QueryClient, { id, wants }: Job) {
  if (!wants || taken.has(`${id} ${wants.call}`) || wants.device !== (await thisDevice())) return
  taken.add(`${id} ${wants.call}`)
  const { presses } = device(),
    does = (
      wants.does === 'use'
        ? presses && ((what: With<'use'>) => doInApp(client, presses, id, what))
        : device().does?.with[wants.does]
    ) as ((what: unknown, job: string) => Promise<Did>) | undefined
  if (
    !does ||
    !(await toJobs(client, { do: 'begin', id, call: wants.call }).then(
      () => true,
      () => false,
    ))
  )
    return
  const did = await does(wants.with, id).then(
    async (how) => {
      // What it opened for them is where a page of theirs goes next.
      if (OPENS.has(wants.does) && !how.holds)
        await device()
          .does?.keepPlace(id, true)
          .catch(() => {})
      return { worked: true, ...how }
    },
    (error: unknown) => ({
      worked: false,
      said: error instanceof Cannot ? error.message : 'It didn’t work on this computer.',
    }),
  )
  await toJobs(client, { do: 'did', id, call: wants.call, ...did }).catch(() => {})
}
async function doInApp(client: QueryClient, presses: Presses, job: string, what: With<'use'> & { wrote?: string[] }) {
  const person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  return workInApp(presses, what, {
    next: (asked) =>
      ask<Next>('/api/pressing', { method: 'POST', as: person.id, body: asked }).catch((error) => {
        throw new Cannot(asFault(error).says)
      }),
    isStopped: () => stopped.has(job),
  })
}
const stopped = new Set<string>()

/** Said yes, and the last press is on this computer. Our server lets only one page begin it, and only once. */
async function pressHere(client: QueryClient, { id, here, words, fixed, stoodAt }: MyCard) {
  if (taken.has(`${id} ${stoodAt}`)) return
  taken.add(`${id} ${stoodAt}`)
  const { presses } = device(),
    person = await somebody(client),
    mine = await thisDevice()
  if (!presses || !here || !person || here.device !== mine) return
  const say = (how: Ended) => toCardsOf(client, person.id, { do: 'ended', id, device: mine, how })
  const asked = Date.now()
  if (
    !(await toCardsOf(client, person.id, { do: 'begin', id, device: mine }).then(
      () => true,
      () => false,
    ))
  )
    return
  // The computer slept in between, and by now the card may say that nobody knows.
  const how: Ended =
    Date.now() - asked > BEGINS_WITHIN_MS
      ? { is: 'no', why: 'This computer was asleep, so I didn’t press it.' }
      : await presses.press(here.holds, fixed ? undefined : words).catch((): Ended => ({ is: 'unsure' }))
  // Said again if it didn't arrive: nobody else knows how it went.
  await say(how)
    .catch(() => say(how))
    .catch(() => {})
}
/** They may have pressed it themselves meanwhile. Then the card says so. */
async function seeHere(client: QueryClient, { id, here }: MyCard) {
  const { presses } = device(),
    person = await somebody(client),
    mine = await thisDevice()
  if (!presses || !here || !person || here.device !== mine || (await presses.how(here.holds)) !== 'there') return
  await toCardsOf(client, person.id, { do: 'ended', id, device: mine, how: { is: 'there' } }).catch(() => {})
}
const LOOKS_EVERY_MS = 3_000,
  BEGINS_WITHIN_MS = 10_000

/** Its last press is on another computer of theirs. */
export function useIsElsewhere(there: string | undefined) {
  const [mine, setMine] = useState<string>()
  useEffect(() => {
    let isOn = true
    if (there)
      void thisDevice().then((its) => {
        if (isOn) setMine(its)
      })
    return () => {
      isOn = false
    }
  }, [there])
  return there !== undefined && mine !== undefined && there !== mine
}

/** For as long as Kakite is open here. */
export function useDoesHere() {
  const client = useQueryClient(),
    { jobs, cards } = useThings(),
    wanted = jobs.filter(({ wants }) => wants),
    here = cards.filter((card) => card.here && !card.here.begun),
    going = here.filter(({ stands }) => stands === 'sending'),
    isWaiting = here.some(({ stands }) => stands === 'waiting')
  useEffect(() => {
    for (const { id, stands } of jobs)
      if (stands === 'stopped') stopped.add(id)
      else stopped.delete(id)
    for (const job of wanted) void doHere(client, job)
    for (const card of going) void pressHere(client, card)
  })
  const look = useEffectEvent(() => {
    for (const card of here) if (card.stands === 'waiting') void seeHere(client, card)
  })
  useEffect(() => {
    if (!isWaiting || !device().presses) return
    const timer = setInterval(look, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [isWaiting])
}
