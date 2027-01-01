// Offers to connect an app, or to sign in again there.
import { appOf } from '../../apps/which-apps.ts'
import { connectedOf } from '../../apps/connected.ts'
import { FREE } from '../../jobs.ts'
import { theyAnswered } from '../ask-them.ts'
import { text, tool } from '../tool.ts'

export const connectApp = tool({
  name: 'connect_app',
  description:
    "Offer to connect one app, or to sign in again where they were signed out. By the name find_an_app or their list gave it. They sign in on that app's own page, and then you go on by yourself.",
  takes: { app: text },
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
    if ('how' in app && app.how === 'not yet')
      return job.back(call, {
        did_not_work: `${app.name} doesn't let anybody like you in yet. Say that, and do without it.`,
      })
    await job.save(() => ({
      stands: 'asking',
      shows: { needs: { app: app.app, name: app.name, ...(out && { id: out.id }) } },
      ...FREE,
    }))
    return false
  },
})
