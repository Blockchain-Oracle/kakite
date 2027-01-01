// The last words of a job: what stands under them, and where they're from.
import { HELP, type HelpId } from '@kakite/core/help/help'
import { THE_WEB, type Job, type Link } from '@kakite/core/kept/job'
import { answer, endsAs, FREE, isCall, lookedAt, type Call, type Row } from '../kept/jobs.ts'
import type { Item } from '../openai.ts'
import { onlyRemembered } from './around.ts'
import { argsOf } from './heard.ts'
import { howKakiteWorks } from './tools/how-kakite-works.ts'
import type { Working } from './working.ts'

const MOST_PAGES = 4

/** Where the answer is from, for them to open. And the part of Kakite that it's about. */
export function cameFrom(
  job: Working,
  now: Row,
  output: Item[] = [],
  links: Link[] = [],
): Pick<Job, 'links' | 'looked' | 'isUnchecked' | 'part'> {
  const heard = [...now.heard, ...output] as Item[],
    pages = links.length ? links : job.pages.slice(0, MOST_PAGES),
    looked = lookedAt({
      ...now,
      steps: output.some(({ type }) => type === 'web_search_call')
        ? [...now.steps, { id: '', says: THE_WEB, stands: 'done', source: THE_WEB }]
        : now.steps,
    })
  // What came before this question was for another answer.
  const calls = heard.slice(now.from.began?.heard ?? 0).filter(isCall)
  const about = calls.findLast(({ name }) => name === howKakiteWorks.name),
    part = about && String(argsOf(about).about)
  return {
    ...(pages.length && { links: pages }),
    ...(looked.length && { looked }),
    ...(!pages.length && !looked.length && !calls.length && { isUnchecked: true }),
    ...(part && part in HELP && { part: part as HelpId }),
  }
}

/** So that "how did you know that?" can be answered with the line itself, and the day it's from. */
export function recalled(job: Working, says: string): Pick<Job, 'remembered'> {
  const its = onlyRemembered(job, says).map(({ id }) => id)
  return its.length ? { remembered: its } : {}
}

export const waitsForThem = (job: Working, { name }: Call) => job.own(name)?.ends === 'asks'
/** That's its whole answer, unless something came in between. */
export async function endsWith(job: Working, call: Call, shows: (now: Row) => Row['shows']): Promise<boolean> {
  // They answered something after this was written, so it doesn't know that yet.
  const last = job.heard.at(-1),
    isLate =
      last?.type === 'function_call_output' &&
      job.heard.some((item) => isCall(item) && item.call_id === last.call_id && waitsForThem(job, item))
  await job.save((now) => {
    const isEnd = !isLate && !now.saidSince.length && !now.undoing.length
    return {
      ...job.hear(
        answer(
          call,
          isEnd
            ? { shown: true }
            : { not_shown: 'Something came in between. Look at that first, and then answer again.' },
        ),
      )(now),
      ...(isEnd && { stands: endsAs(now), shows: shows(now), ...FREE }),
    }
  })
  return job.row.stands === 'going'
}
