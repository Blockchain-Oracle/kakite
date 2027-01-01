// Looks for apps they haven't connected.
import { z } from 'zod'
import { appsFor } from '../../apps/which-apps.ts'
import { strings, tool } from '../tool.ts'

export const findAnApp = tool({
  name: 'find_an_app',
  description: "Look for apps they haven't connected that could do this.",
  takes: { goals: strings },
  looks: true,
  isPrivate: false,
  gives: (output) => [output],
  run: async (job, _call, args) => {
    const goals = z.array(z.string()).catch([]).parse(args.goals)
    return {
      apps: (await appsFor(job.row.owner, goals))
        .filter(({ app }) => !job.apps.some((one) => one.app === app))
        .map(({ app, name, does }) => ({ app, name, does })),
      note: 'The search always answers with something. Only offer one that really does this.',
    }
  },
})
