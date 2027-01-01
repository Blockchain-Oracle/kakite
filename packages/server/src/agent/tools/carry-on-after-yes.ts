// Waits until they've decided about every card of this job, and goes on from there.
import { eq } from 'drizzle-orm'
import { db } from '../../db/index.ts'
import { cards } from '../../db/schema.ts'
import { FREE } from '../../kept/jobs.ts'
import { BECAME } from '../the-card.ts'
import { text, tool } from '../tool.ts'

export const carryOnAfterYes = tool({
  name: 'carry_on_after_yes',
  description:
    'Only when something they asked for has to come after a card really went. You are told what became of each card.',
  takes: { what: text },
  looks: false,
  ends: 'asks',
  run: async (job, call, args) => {
    const group = await db().select().from(cards).where(eq(cards.group, job.row.id)),
      waits = group.filter(({ stands }) => ['waiting', 'counting', 'sending', 'not-sent'].includes(stands))
    if (waits.length && !job.row.saidSince.length) {
      await job.save(() => ({ stands: 'waits', shows: { says: String(args.what) }, ...FREE }))
      return false
    }
    return job.back(call, {
      cards: group.map(({ about, to, stands, link, why }) => ({
        about,
        to: to.map(({ name }) => name),
        became: BECAME[stands],
        link,
        why,
      })),
    })
  },
})
