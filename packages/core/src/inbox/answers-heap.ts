// What they say to many emails in front of them: put them away, leave them, or something that somebody has to think about.
import { saysYes } from '../kept/job.ts'
import { bareName } from '../kept/thing.ts'

const THEM = '(?:them|these|those|all|everything|it)(?: all| of (?:them|these|those|it))?',
  GOES = new RegExp(
    `^(?:(?:yes|ok|okay|sure) )?(?:please )?(?:(?:put|move|clear|tidy|get|take) ${THEM}(?: emails| mails)? away|(?:put|clear|tidy) away ${THEM}|(?:archive|hide) ${THEM})(?: please)?$`,
  ),
  STAYS =
    /^(?:no )?(?:(?:keep|leave) (?:them|these|those|all|everything|it)(?: all| of them)?(?: there| alone| where they are)?|(?:do not|dont) (?:put|move|clear|archive|touch) (?:them|these|those|it|anything)(?: away)?)$/
/** What they say to the heap in front of them. Deleting is something else, and so is "all but Fern's". */
export function answersHeap(said: string): 'away' | 'keep' | undefined {
  const bare = bareName(said)
  return saysYes(said) || GOES.test(bare) ? 'away' : STAYS.test(bare) ? 'keep' : undefined
}
/** For whoever thinks, when it's something else: how many it is, and nothing of what's in them. */
export const tellsHeap = (title: string) =>
  `Showed them what that would be: ${title}. Nothing was put away yet. They see it in front of them, with “Put away” and “Keep them”.`
