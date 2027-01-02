// What they asked Kakite to do. It is done on our server, so it goes on with everything here closed. Only what has to happen on this very device is done here.
import { Cannot } from '@kakite/core/deeds/deed'
import { isInAWindow, type Ability, type DidHere, type InAWindow } from '@kakite/core/deeds/index'
import { asFault, Fault } from '@kakite/core/faults'
import { newJob, type AppExample, type Job, type ToJobs } from '@kakite/core/kept/job'
import type { MyCard } from '@kakite/core/kept/kept'
import type { Sweeps } from '@kakite/core/inbox/heap'
import type { Puts } from '@kakite/core/kept/puts'
import type { Writes } from '@kakite/core/kept/writes'
import type { Ended, Next, Presses } from '@kakite/core/deeds/pressing'
import type { WhichLetter } from '@kakite/core/inbox/thread'
import type { Sees } from '@kakite/core/asking/seeing'
import { asTheyHaveIt } from './files.ts'
import { ask } from './ask.ts'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { workInApp, type Asks } from './pressing.ts'
import { writeThere } from './write-there.ts'

/** A browser's page is a device of its own, for as long as it's open. */
let page: string | undefined
export const thisDevice = async () => (await device().does?.id()) ?? (page ??= crypto.randomUUID())

/** What they do with a job, and how it stands then. */
export async function toJobs(engine: Engine, asked: ToJobs, owner?: string): Promise<Job | undefined> {
  const here = engine.me.whileHere(),
    person = await engine.me.somebody()
  if (!person) throw new Fault('who-is-this')
  if (!here() || (owner && person.id !== owner)) throw new Fault('somebody-else')
  try {
    const { jobs } = await ask<{ jobs: Job[] }>('/api/jobs', { method: 'POST', as: person.id, body: asked })
    if (!here() || engine.me.person()?.id !== person.id) throw new Fault('somebody-else')
    engine.things.putNews(person.id, { jobs })
    return jobs[0]
  } catch (error) {
    if (['job-over', 'not-yours'].includes(asFault(error).code)) await engine.things.lookAgain()
    throw asFault(error)
  }
}

/** Asks for something to be done, and gives back its name. When the answer got lost, it's asked once more: the same name is the same job. */
export async function begin(
  engine: Engine,
  words: string,
  {
    id: previous,
    note,
    routine,
    example,
    sees,
    selected,
    about,
    did,
    file,
    signed,
    typed,
    picked,
    to,
    letter,
    writes,
    puts,
    sweeps,
    seen,
  }: {
    id?: string
    note?: string
    /** They want it again and again, and it's kept there by now. This is the first time. */ routine?: string
    example?: AppExample
    sees?: Sees | undefined
    selected?: string | undefined
    about?: string | undefined
    /** What a plain rule did just before. */ did?: { asked: string; said: string } | undefined
    /** The one in front of them. */ file?: string | undefined
    signed?: boolean
    /** What's in the box in front of them by now, because Kakite put it there. */ typed?: string | undefined
    /** An answer they picked, that has to be written there first, and who it's to. */ picked?: string | undefined
    to?: string | undefined
    /** Somebody's letter that lay open, and this is their answer to it. */ letter?: WhichLetter | undefined
    /** Exact words they picked for somebody they know. */ writes?: Writes | undefined
    /** Exactly what goes into their calendar. */ puts?: Puts | undefined
    /** Which emails are put away, many at once. */ sweeps?: Sweeps | undefined
    /** How much of the last answer they'd seen signed, when they stopped that. */ seen?: number | undefined
  } = {},
  attempt?: { id: string; owner: string },
): Promise<string> {
  const person = file && (await engine.me.somebody()),
    its = person ? await asTheyHaveIt(engine, file, person.id) : file
  const id = attempt?.id ?? previous ?? newJob(),
    asked: ToJobs = {
      do: 'ask',
      id,
      words,
      ...(note && { note }),
      ...(routine && { routine }),
      ...(example && { example }),
      device: await thisDevice(),
      can: engine.deeds.forJobs(),
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(sees && { sees }),
      ...(selected && { selected }),
      ...(about && { about }),
      ...(did && { did }),
      ...(its && { file: its }),
      ...(signed && { signed }),
      ...(typed && { typed }),
      ...(picked && { picked }),
      ...(to && { to }),
      ...(letter && { letter }),
      ...(writes && { writes }),
      ...(puts && { puts }),
      ...(sweeps && { sweeps }),
      ...(seen !== undefined && { seen }),
    }
  await device()
    .does?.keepPlace(id)
    .catch(() => {})
  await toJobs(engine, asked, attempt?.owner).catch((error) => {
    if (asFault(error).code !== 'cant-reach-us') throw error
    return toJobs(engine, asked, attempt?.owner)
  })
  return id
}

/** As soon as it stands like that. Nothing, when it isn't there any more. */
export const whenJob = (engine: Engine, id: string, isSo: (job: Job) => boolean) =>
  new Promise<Job | undefined>((resolve) => {
    const look = () => {
        const job = engine.things.jobNow(id)
        if (job && !isSo(job)) return
        stop()
        resolve(job)
      },
      stop = engine.asks.getQueryCache().subscribe(look)
    look()
  })

const OPENS = new Set<Ability>(['open', 'use'])
/** Two pages of one device hear of the same job. Our server lets the first one do it. */
const taken = new Set<string>()
export async function doHere(engine: Engine, { id, wants }: Job) {
  if (!wants || taken.has(`${id} ${wants.call}`) || wants.device !== (await thisDevice())) return
  taken.add(`${id} ${wants.call}`)
  const { presses } = device(),
    { does: name } = wants,
    does = (
      isInAWindow(name) && name !== 'fill_in'
        ? presses && ((what: never) => doInAWindow(engine, presses, { job: id, name }, what))
        : engine.deeds.does(name)
    ) as ((what: unknown, job: string) => Promise<DidHere>) | undefined
  if (
    !does ||
    !(await toJobs(engine, { do: 'begin', id, call: wants.call }).then(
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
  await toJobs(engine, { do: 'did', id, call: wants.call, ...did }).catch(() => {})
}
async function doInAWindow(
  engine: Engine,
  presses: Presses,
  { job, name }: { job: string; name: Exclude<InAWindow, 'fill_in'> },
  what: never,
) {
  const person = await engine.me.somebody()
  if (!person) throw new Fault('who-is-this')
  const asks: Asks = {
    next: (asked) =>
      ask<Next>('/api/pressing', { method: 'POST', as: person.id, body: asked }).catch((error) => {
        throw new Cannot(asFault(error).says)
      }),
    isStopped: () => stopped.has(job),
  }
  return { use: workInApp, write_there: writeThere }[name](presses, what, asks)
}
export const stopped = new Set<string>()

/** Said yes, and the last press is on this computer. Our server lets only one page begin it, and only once. */
export async function pressHere(engine: Engine, { id, here, words, fixed, stoodAt }: MyCard) {
  if (taken.has(`${id} ${stoodAt}`)) return
  taken.add(`${id} ${stoodAt}`)
  const { presses } = device(),
    person = await engine.me.somebody(),
    mine = await thisDevice()
  if (!presses || !here || !person || here.device !== mine) return
  const say = (how: Ended) => engine.things.toCards(person.id, { do: 'ended', id, device: mine, how })
  const asked = Date.now()
  if (
    !(await engine.things.toCards(person.id, { do: 'begin', id, device: mine }).then(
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
export async function seeHere(engine: Engine, card: MyCard) {
  const { id, here } = card,
    { presses } = device(),
    person = await engine.me.somebody(),
    mine = await thisDevice()
  if (!presses || !here || !person || here.device !== mine) return
  const how = await presses.how(here.holds)
  engine.box.looked(card, how)
  if (how.is !== 'there') return
  await engine.things.toCards(person.id, { do: 'ended', id, device: mine, how: { is: 'there' } }).catch(() => {})
}
export const LOOKS_EVERY_MS = 3_000,
  BEGINS_WITHIN_MS = 10_000
