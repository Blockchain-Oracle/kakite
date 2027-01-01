// Offers to connect an app, or to sign in again there.
import { appOf } from '../../apps/which-apps.ts'
import { connectedOf } from '../../apps/connected.ts'
import { FREE } from '../../jobs.ts'
import { theyAnswered } from '../ask-them.ts'
import { text, tool } from '../tool.ts'

export const connectApp = tool({
  name: 'connect_app',
  description:
    "Offer to connect one app, or to sign in again where they were signed out. By the name find_an_app or their list gave it. They sign in on that app's own page, and then you go on by yourself. If it's for a message they asked you to send: `to` is who it's for, as they call them, and `words` exactly what it will say. Otherwise both are empty. A message in an app nobody can connect, like WhatsApp, goes in here too: then they get the words to take there.",
  takes: { app: text, to: text, words: text },
  looks: false,
  ends: 'asks',
  run: async (job, call, args) => {
    const mine = (await connectedOf(job.row.owner)).filter((one) => one.app === args.app),
      [out] = mine.filter(({ works }) => !works)
    if (mine.length && !out)
      return job.back(call, { connected: true, note: 'Search for its actions now, or do again what you were doing.' })
    if (await theyAnswered(job, call)) return true
    const app = out ?? (await appOf(String(args.app)).catch(() => undefined))
    if (!app) return job.back(call, { did_not_work: 'There is no app with that name.' })
    const isClosed = 'how' in app && app.how === 'not yet',
      message = args.to && args.words ? { to: String(args.to), words: String(args.words) } : undefined,
      // On a Mac it's written there on the screen. A page can only hand over the words.
      byHand = isClosed && message && !job.row.from.can.includes('use')
    if (isClosed && !byHand)
      return job.back(call, {
        did_not_work: `${app.name} doesn't let anybody like you in yet. Say that, and do without it.`,
      })
    await job.save(() => ({
      stands: 'asking',
      shows: {
        needs: {
          app: app.app,
          name: app.name,
          ...(out && { id: out.id }),
          ...(message && { for: message }),
          ...(byHand && { byHand }),
        },
      },
      ...FREE,
    }))
    return false
  },
})
