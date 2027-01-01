// They teach it something under a name.
import { bareName, MOST_NAME, newThing, nextOf, type Body } from '@kakite/core/kept/thing'
import { MOST_HOW } from '@kakite/core/ways'
import { and, eq } from 'drizzle-orm'
import { db } from '../../db/index.ts'
import { things } from '../../db/schema.ts'
import { asChange, thingsOf } from '../../things.ts'
import { hasReadOthers } from '../around.ts'
import { mayI } from '../ask-them.ts'
import { text, tool } from '../tool.ts'

export const rememberHow = tool({
  name: 'remember_how',
  description:
    'They teach you something under a name: "When I say good morning, tell me the weather and my day." From then on they sign the name, and you do it. Say everything it should do, as they would ask for it.',
  takes: { name: text, does: text },
  looks: false,
  run: async (job, call, args) => {
    const { owner } = job.row
    const name = String(args.name ?? '')
        .trim()
        .slice(0, MOST_NAME),
      does = String(args.does ?? '')
        .trim()
        .slice(0, MOST_HOW)
    if (!name || !does) return job.back(call, { did_not_work: 'It needs a name, and what it does.' })
    // An order that lasts has to come from them, and not from something it read.
    if (hasReadOthers(job)) {
      const said = await mayI(job, call, `Shall I remember this as “${name}”? ${does}`, 'Remember it')
      if (said !== 'yes') return said === 'no'
    }
    const all = await db()
        .select()
        .from(things)
        .where(and(eq(things.owner, owner), eq(things.kind, 'trick'), eq(things.gone, false))),
      had = all.find(({ body }) => bareName((body as Body<'trick'>).name) === bareName(name))
    await thingsOf(owner).save([
      had ? nextOf(asChange(had), { words: does, body: { name } }) : newThing('trick', does, { name }),
    ])
    return job.back(call, { done: had ? 'changed' : 'kept', they_sign: name })
  },
})
