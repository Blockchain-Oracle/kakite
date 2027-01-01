// What a job knows, and from whom. Every rule about addresses, and about words that only the memory knew, asks here.
import { broughtUp } from '@kakite/core/memory/along'
import { isGiven, namesASite, pagesIn, type Around } from '../kinds.ts'
import { addressesIn } from '../memory.ts'
import { givenIn, readHow } from './heard.ts'
import type { Working } from './working.ts'

/** It has read something that isn't from them. A page on the web counts too: anybody can have written that. */
export const hasReadOthers = (job: Working) =>
  job.row.readOthers || job.heard.some(({ type }) => type === 'web_search_call')
/** The app it looked in last. */
export function lastReadIn(job: Working) {
  const app = job.row.steps.findLast((one) => one.looks && one.app)?.app
  return job.apps.find((one) => one.app === app)?.name
}
export function around(job: Working): Around {
  const { read, partly } = readHow(job.heard)
  return {
    read,
    partly,
    mine: job.apps.flatMap(({ as }) => (as.who?.includes('@') ? [as.who] : [])),
    hasRead: hasReadOthers(job),
    known: [
      ...givenIn(job.heard, job.own),
      ...addressesIn(job.memory?.has ?? { people: [] }),
      ...job.row.steps.flatMap(({ link }) => link ?? []),
    ].join('\n'),
  }
}
/** It has read what others wrote, and now there's an address in its words that nobody gave. */
export function isStrange(job: Working, words: string) {
  const { known, hasRead } = around(job)
  return hasRead && pagesIn(words).some((page) => !isGiven(page, known))
}
/** Pressing one of its buttons counts as saying it. So none has an address in it that came from nowhere. */
export function makesUp(job: Working, button: string) {
  const { known } = around(job)
  return [...pagesIn(button), ...namesASite(button)].some((page) => !isGiven(page, known))
}
/** Lines about them that only the memory knew, and that stand in these words now. The brain's own steps don't count as knowing it: it read the lines. */
export function onlyRemembered(job: Working, words: string) {
  const { read } = around(job)
  return broughtUp(
    words,
    [job.saidAll, ...job.agreed, ...givenIn(job.heard, job.own), JSON.stringify(read)].join('\n'),
    job.memory?.has.facts ?? [],
  )
}
