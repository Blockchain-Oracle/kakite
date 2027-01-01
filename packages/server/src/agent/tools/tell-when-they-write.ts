// "Tell me when the seller answers." Somebody they know is looked for by a rule, and no brain is asked. This is for the others: it finds out which address or which chat it is, and from then on the rule looks.
import { isMail } from '@kakite/core/apps/app'
import { MOST_ADDRESS, MOST_NAME, newThing, type Body } from '@kakite/core/kept/thing'
import { saysWatching } from '@kakite/core/kept/lookout'
import { z } from 'zod'
import { wentTo } from '../../inbox/went-to.ts'
import { READERS } from '../../inbox/read.ts'
import { answer } from '../../kept/jobs.ts'
import { thingsOf } from '../../things.ts'
import { isStrange } from '../around.ts'
import { text, tool } from '../tool.ts'
import type { Working } from '../working.ts'

const Takes = z.object({
    name: z.string().trim().catch(''),
    address: z.string().trim().catch(''),
    app: z.string().catch(''),
    chat: z.string().trim().catch(''),
    every: z.boolean().catch(false),
  }),
  AN_EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/
type Whom = NonNullable<Body<'lookout'>['whom']>

export const tellWhenTheyWrite = tool({
  name: 'tell_when_they_write',
  description:
    'They want to be told when one certain person writes to them. Kakite looks out for it by itself from now on, in their email and their direct messages, and you don’t come back for it. "name": what they call them, as they would read it: "The seller". "address": their email address, as it stands in an email from them, or empty. For somebody who writes in a chat app instead: "app", as it stands in the list, and "chat", that app’s own id of the direct chat with them. "every": not only the next time. Find the address or the chat first, and ask them when there are two.',
  takes: { name: text, address: text, app: text, chat: text, every: { type: 'boolean' } },
  looks: false,
  run: async (job, call, args) => {
    const { name, address, app, chat, every } = Takes.parse(args),
      called = name.slice(0, MOST_NAME),
      not = (why: string) => job.back(call, { did_not_work: why })
    if (!called) return not('Say what they call them.')
    if (isStrange(job, `${called} ${address}`)) return not('There is an address in it that nobody gave you.')
    const whom = address ? inMail(job, address) : await inChat(job, app, chat)
    if (typeof whom === 'string') return not(whom)
    const fresh = newThing('lookout', called, {
      whom,
      since: new Date().toISOString(),
      ...(every && { every: true as const }),
    })
    await thingsOf(job.row.owner).save([fresh])
    await job.step(
      call.call_id,
      { says: saysWatching(called, every).replace(/\.$/, ''), stands: 'done', due: fresh.id, canUndo: true },
      job.hear(answer(call, { done: true, id: fresh.id })),
    )
    return true
  },
})

/** Where it goes, or why it can't. */
const readable = (job: Working) => job.apps.filter(({ app, works, isOwn }) => READERS[app] && works && !isOwn),
  ASKS_FIRST = 'They want to be asked before anything is read there, so nobody can look by itself. Tell them that.'
function inMail(job: Working, address: string): Whom | string {
  const mails = readable(job).filter(({ app }) => isMail(app))
  if (!AN_EMAIL.test(address) || address.length > MOST_ADDRESS) return 'That isn’t an email address.'
  if (!mails.length) return 'None of their connected apps is a mailbox that can be looked at. Offer them Gmail.'
  return mails.some(({ may }) => may.reads === 'always') ? { address: address.toLowerCase() } : ASKS_FIRST
}
async function inChat(job: Working, app: string, chat: string): Promise<Whom | string> {
  const one = readable(job).find((its) => !isMail(its.app) && [its.label, its.app, its.name].includes(app))
  if (!one || !chat) return 'Say their email address, or the app and the id of the direct chat with them.'
  if (one.may.reads !== 'always') return ASKS_FIRST
  const thread = await wentTo(job.row.owner, one, { channel: chat })
  return thread ? { at: one.id, chat: thread } : 'That isn’t a direct chat with one person.'
}
