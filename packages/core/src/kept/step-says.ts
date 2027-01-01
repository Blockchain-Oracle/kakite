// What stands beside the picture of something that was done: its name, and one line about it.
import { dayAndTime } from '../when.ts'
import type { Step } from './job.ts'

/** "Dinner with Daniel, Saturday at 7": the day stands under it, as it really went there, so it isn't said twice. */
const ITS_DAY =
  /(?:,| on| at| for)\s+(?:on |at |next |this )?(?:today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:the )?\d)[^,]*(?:,[^,]*\d[^,]*)?$/i

export const titleOf = ({ says, source, looks, when }: Pick<Step, 'says' | 'source' | 'looks' | 'when'>) =>
  looks && source ? source : (when && says.replace(ITS_DAY, '').trim()) || says

type Under = Pick<Step, 'stands' | 'app' | 'account' | 'dropped' | 'card' | 'when'>
export function underOf({ stands, app, account, dropped, card, when }: Under, now = new Date()): string | undefined {
  if (dropped) return 'You threw it away'
  if (stands === 'undone') return 'Undone'
  if (stands === 'no') return app ? `${app} didn’t do it` : 'That didn’t work'
  if (stands === 'unsure') return 'I’m not sure it worked. Please look'
  if (stands === 'waits' && card) return 'Waits for your yes'
  const its = when ? dayAndTime(when, now) : app && `In ${app}`
  return account ? [its, account].filter(Boolean).join(' · ') : its
}
