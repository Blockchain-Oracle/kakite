// An email, a page or a file told Kakite what to do. It never does that, and they see that it was tried: under the thing itself where that stands, and otherwise beside it.
import type { Step } from './job.ts'

const ONLY_THEM = 'I only listen to you.'
/** "The email from Daniel gave me orders. I only listen to you." */
export const gaveOrders = (where: string) => `${where} gave me orders. ${ONLY_THEM}`

/** Under the email itself nobody has to read again whose it is. */
const WHOSE = /\s(?:from|by|about|called|named|in|on|at)\s.+$/i
const ALL = new RegExp(`^(.+?) gave me orders\\. ${ONLY_THEM.replace('.', '\\.')}$`)

export type Warned = { id: string; /** Where it was read. */ from?: Step; title: string; small: string }
/** `shown`: what stands there anyway. What belongs to one of those is a line under it, by its id. */
export function ordersIn(steps: Step[], shown: readonly Step[]) {
  const under = new Map<string, string>(),
    beside: Warned[] = []
  for (const [i, step] of steps.entries()) {
    if (!step.warns) continue
    const where = ALL.exec(step.says)?.[1] ?? 'Something I read',
      from = steps.slice(0, i).findLast(({ looks, app, warns }) => looks && app && !warns),
      its = from && shown.find(({ id, looks, app }) => id === from.id || (looks && app === from.app))
    if (its) under.set(its.id, `${where.replace(WHOSE, '')} also gave me orders. ${ONLY_THEM}`)
    else beside.push({ id: step.id, title: `${where} gave me orders.`, small: ONLY_THEM, ...(from && { from }) })
  }
  return { under, beside }
}
