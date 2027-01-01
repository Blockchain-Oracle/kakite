// Offers to connect an app, or to sign in again there. A message doesn't have to wait for that: where they're signed in on the computer in front of them, it's written there first (rule 22).
import { canWriteAt, NOT_IN_THE_LIST } from '@kakite/core/apps/write-at'
import type { With } from '@kakite/core/deeds/index'
import { connectedOf } from '../../apps/connected.ts'
import { appOf } from '../../apps/which-apps.ts'
import { FREE, type Call, type Row } from '../../kept/jobs.ts'
import { isGiven } from '../../kinds.ts'
import { around } from '../around.ts'
import { mayTell, theyAnswered } from '../ask-them.ts'
import { want } from '../on-device.ts'
import { text, tool, type Args } from '../tool.ts'
import type { Working } from '../working.ts'

type There = With<'write_there'>
/** Nothing, when it can't be written on their screen. An address nobody gave is none: on a page it's filled in before they've seen it. */
function onTheirScreen(job: Working, { key, app }: Pick<There, 'key' | 'app'>, args: Args): There | undefined {
  const [to, words, address, about] = [args.to, args.words, args.address, args.about].map((one) =>
      String(one ?? '').trim(),
    ),
    isTheirs = Boolean(address) && isGiven(address!, around(job).known)
  return job.row.from.can.includes('write_there') &&
    to &&
    words &&
    canWriteAt({ app: key, ...(isTheirs && { address }) })
    ? { key, app, to, words: job.texts.fill(words), ...(isTheirs && { address }), ...(about && { about }) }
    : undefined
}
const isOpen = ({ stands }: Row['steps'][number]) => stands === 'waits' || stands === 'doing'

export const connectApp = tool({
  name: 'connect_app',
  description:
    "Offer to connect one app, or to sign in again where they were signed out. By the name find_an_app or their list gave it. They sign in on that app's own page, and then you go on by yourself. If it's for a message they asked you to send: `to` is who it's for, as they call them, `words` exactly what it will say, `address` their email address if it's an email and you were given one, and `about` its subject, in two to five words. Otherwise all four are empty. On their own computer a message may then be written right there on the screen, and nothing has to be connected. A message in an app nobody can connect, like WhatsApp, goes in here too.",
  takes: { app: text, to: text, address: text, about: text, words: text },
  looks: false,
  ends: 'asks',
  run: async (job, call, args) => {
    const mine = (await connectedOf(job.row.owner)).filter((one) => one.app === args.app),
      [out] = mine.filter(({ works }) => !works)
    if (mine.length && !out)
      return job.back(call, { connected: true, note: 'Search for its actions now, or do again what you were doing.' })
    if (await theyAnswered(job, call)) return true
    const key = String(args.app),
      app = out ?? (await appOf(key).catch(() => undefined)),
      name = app?.name ?? NOT_IN_THE_LIST[key]
    if (!name) return job.back(call, { did_not_work: 'There is no app with that name.' })
    const there = onTheirScreen(job, { key, app: name }, args)
    if (there && !job.row.steps.some(({ id }) => id === call.call_id)) return writeThere(job, call, there)
    const isClosed = !app || ('how' in app && app.how === 'not yet'),
      message = args.to && args.words ? { to: String(args.to), words: String(args.words) } : undefined
    if (isClosed && !message)
      return job.back(call, {
        did_not_work: `${name} doesn't let anybody like you in yet. Say that, and do without it.`,
      })
    await job.save((now) => ({
      stands: 'asking',
      // Their computer never said how it went.
      steps: now.steps.map((one) =>
        one.id === call.call_id && isOpen(one) ? { ...one, stands: 'no' as const, dropped: true } : one,
      ),
      shows: {
        needs: {
          app: app?.app ?? key,
          name,
          ...(out && { id: out.id }),
          ...(message && { for: message }),
          ...(isClosed && { byHand: true }),
        },
      },
      ...FREE,
    }))
    return false
  },
})
async function writeThere(job: Working, call: Call, there: There) {
  const theyLet = await mayTell(job, call, there.words)
  if (theyLet !== 'yes') return theyLet === 'no'
  await want(
    job,
    { call: call.call_id, does: 'write_there', with: there },
    { says: `Write it in ${there.app}`, looks: false },
  )
  return false
}
