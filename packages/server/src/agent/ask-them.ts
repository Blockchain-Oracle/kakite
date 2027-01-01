// Asking them something before it goes on. It's asked once, and what they say is only taken for an answer when it really is one.
import type { Detail } from '@kakite/core/cards/card'
import { saysYes } from '@kakite/core/kept/job'
import { answer, FREE, type Call, type Row } from '../kept/jobs.ts'
import { onlyRemembered } from './around.ts'
import type { Working } from './working.ts'

/** A question of our own, before a step. It's kept as one, so the answer finds it. */
export const ASKED = 'ask:'

/** Something that isn't an app's and still needs their word. It's asked once, and only a plain yes is one. Anything else they say goes to the brain. */
export async function mayI(
  job: Working,
  call: Call,
  says: string,
  yes: string,
  more: Detail[] = [],
  not = 'They were asked first, and it has NOT happened.',
): Promise<'yes' | 'no' | 'asked'> {
  const id = `${ASKED}${call.call_id}`,
    hasAsked = job.row.steps.some((step) => step.id === id),
    said = job.row.saidSince.join('\n'),
    isYes = saysYes(said, yes),
    without = (now: Row) => now.steps.filter((step) => step.id !== id)
  if (!hasAsked || !said) {
    await job.save((now) => ({
      stands: 'asking',
      shows: { question: { says, choices: [yes, 'No'], may: true, ...(more.length && { more }) } },
      steps: [...without(now), { id, says, stands: 'waits', looks: true }],
      ...FREE,
    }))
    return 'asked'
  }
  await job.save((now) => ({
    saidSince: [],
    steps: without(now),
    ...(!isYes && job.hear(answer(call, { not_done: not, they_said: job.texts.hide(said) }))(now)),
  }))
  return isYes ? 'yes' : 'no'
}
/** It would tell somebody something that only the memory knew. That's theirs to say, so they're asked first, in its own words. */
export async function mayTell(job: Working, call: Call, words: string): Promise<'yes' | 'no' | 'asked'> {
  await job.remembers()
  const its = onlyRemembered(job, words)
  if (!its.length) return 'yes'
  const lines = its.map((one) => one.words),
    said = await mayI(
      job,
      call,
      `Shall I tell them this too? ${lines.join(' ')}`,
      'Tell them',
      [],
      'They don’t want that told. Leave it out of the words, and then do it again without it.',
    )
  if (said === 'yes') job.agreed.push(...lines)
  return said
}
/** They said something since they were asked, so that's the answer. */
export async function theyAnswered(job: Working, call: Call): Promise<boolean> {
  const [said] = job.row.saidSince
  if (said === undefined) return false
  await job.save((now) => ({
    ...job.hear(answer(call, { they_said: job.texts.hide(now.saidSince.join('\n')) }))(now),
    saidSince: [],
    shows: {},
  }))
  return true
}
