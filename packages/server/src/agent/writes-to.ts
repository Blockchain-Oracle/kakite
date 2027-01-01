// Words they picked for somebody they know: "Can we have lunch on Tuesday at one?". A rule knows where they write to that person, so our own code puts it on a card there, word for word. Only when that's nowhere yet, or in an app a rule can't write in, somebody has to think.
import type { Body } from '@kakite/core/kept/thing'
import { accountOf } from '@kakite/core/sentence/which'
import { and, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { things } from '../db/schema.ts'
import { newEmail } from '../inbox/new-email.ts'
import type { Item } from '../openai.ts'
import { lastOf } from './app-action.ts'
import { ourCall } from './as-tools.ts'
import { cameOf } from './heard.ts'
import { endsHere } from './into-calendar.ts'
import { whereFor } from './where-to.ts'
import type { Working } from './working.ts'

/** Our own name for the step, so a job that's picked up again knows how far it was. */
const WRITES = 'writes-to',
  /** From here on it's the brain's. */ PICKED = 'They picked what to write'

/** Says if there's more to do. Nothing at all when there's nothing like that, or it takes somebody who thinks. */
export async function writesTo(job: Working): Promise<boolean | undefined> {
  const { writes } = job.row.from
  if (!writes || job.heard.some(({ content }) => String(content).startsWith(PICKED))) return undefined
  const [person] = await db()
    .select({ words: things.words, body: things.body })
    .from(things)
    .where(
      and(eq(things.id, writes.to), eq(things.owner, job.row.owner), eq(things.kind, 'person'), eq(things.gone, false)),
    )
  // Forgotten on another device meanwhile.
  if (!person) return job.stuck('I don’t know any more who that is for.')
  const { name, at } = person.body as Body<'person'>,
    called = name && name !== person.words ? `${person.words} (${name})` : person.words
  const went = cameOf(job.heard, WRITES) as { waiting_for_their_yes?: true } | undefined,
    saidMore = job.row.saidSince.length > 0 || job.row.undoing.length > 0
  if (went?.waiting_for_their_yes) return saidMore ? goesFurther(job, called, true) : endsHere(job)
  const call = went || saidMore ? undefined : await emailTo(job, person.words, at)
  if (!call) return goesFurther(job, called)
  await job.save(job.hear(call))
  return true
}

/** Where they write to that person, when it's a mailbox of theirs. */
async function emailTo(job: Working, called: string, at: Body<'person'>['at']): Promise<Item | undefined> {
  const { writes, can } = job.row.from,
    where = whereFor(job.apps, can)(at),
    place = 'is' in where ? where.place : undefined
  if (!place?.address || !('is' in where)) return undefined
  const all = job.apps.filter(({ app, works, may }) => app === where.is.id && works && may.others !== 'never'),
    mail =
      all.find(({ label }) => label === place.account) ??
      accountOf(all, { said: job.row.asked, last: await lastOf(job.row.owner, all) }),
    email = mail && newEmail(mail.app, { to: place.address, about: writes!.about, words: writes!.words })
  return (
    email &&
    ourCall(
      WRITES,
      { ...email, args: { ...email.args, kakite_people: [{ called, is: place.address }] } },
      `Write to ${called}`,
      mail!,
    )
  )
}

/** `isReady`: it waits on its card already, so it's only written anew when they want it otherwise. */
async function goesFurther(job: Working, called: string, isReady = false) {
  const { words, about } = job.row.from.writes!,
    how = isReady
      ? 'It waits for their yes on its card. Change that one if what they say now is about it.'
      : `It isn’t sent yet. Write exactly this, word for word, and do nothing else for what they asked: “${words}” It’s about: ${about}.`
  await job.save(job.hear({ role: 'developer', content: `${PICKED} to ${called}. ${how}` }))
  return undefined
}
