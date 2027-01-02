// What stands beside the picture of something that was done: its name, and one line about it.
import { dayAndTime } from '../when.ts'
import type { Job, Step } from './job.ts'
import { noTimeYet } from './puts.ts'

/** "Dinner with Daniel, Saturday at 7": the day stands under it, as it really went there, so it isn't said twice. */
const ITS_DAY =
  /(?:,| on| at| for)\s+(?:on |at |next |this )?(?:today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:the )?\d)[^,]*(?:,[^,]*\d[^,]*)?$/i

export const titleOf = ({ says, source, looks, when }: Pick<Step, 'says' | 'source' | 'looks' | 'when'>) =>
  looks && source ? source : (when && says.replace(ITS_DAY, '').trim()) || says

type Under = Pick<Step, 'stands' | 'app' | 'account' | 'dropped' | 'card' | 'when'>
/** `puts`: what they had put into their calendar. Without an hour it says so. */
export function underOf(
  { stands, app, account, dropped, card, when }: Under,
  now = new Date(),
  puts?: Job['puts'],
): string | undefined {
  if (dropped) return 'You threw it away'
  if (stands === 'undone') return 'Undone'
  if (stands === 'no') return app ? `${app} didn’t do it` : 'That didn’t work'
  if (stands === 'unsure') return 'I’m not sure it worked. Please look'
  if (stands === 'waits' && card) return 'Waits for your yes'
  const its =
    puts && 'day' in puts && puts.day === when
      ? noTimeYet(puts, now)
      : when
        ? dayAndTime(when, now)
        : app && `In ${app}`
  return account ? [its, account].filter(Boolean).join(' · ') : its
}
