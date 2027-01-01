// What the brain can do with what's remembered. It only says what it understood. Whether that's really from them, and may be kept at all, is found out by each tool, and here it's asked and kept.
// Never tried with the real brain yet: OpenAI's balance is empty since 29 December.
import { isPerson } from '@kakite/core/memory/keeping'
import { bareCalled, isSamePerson } from '@kakite/core/memory/who'
import { bareName, MOST_FACT, type Change } from '@kakite/core/kept/thing'
import { db } from '../db/index.ts'
import type { Call } from '../kept/jobs.ts'
import { linesOf } from '../memory.ts'
import { known } from '../people.ts'
import { thingsOf } from '../things.ts'
import { hasReadOthers, lastReadIn } from './around.ts'
import { mayI } from './ask-them.ts'
import type { Args } from './tool.ts'
import type { Working } from './working.ts'

/** `asks`: their word is needed first. `tells`: nothing was done, and that's why. */
export type Wish = { tells: unknown } | { changes: Change[]; done: unknown; asks?: { says: string; yes: string } }

export const wordsIn = (args: Args, name: string, most: number) =>
  String(args[name] ?? '')
    .trim()
    .slice(0, most)
export const isIn = (words: string, said: string) => ` ${bareName(said)} `.includes(` ${bareCalled(words)} `)

/** What's remembered right now, and what they really said. */
async function aboutNow(job: Working) {
  const { owner, id, from: asked } = job.row,
    its = {
      /** Only what they signed or typed themselves for this. */ said: job.saidAll,
      zone: asked.zone,
      isUnkept: Boolean(asked.unkept),
      /** It has read what others wrote, and in which app the last time. */ hasRead: hasReadOthers(job),
      readIn: lastReadIn(job),
    }
  const [{ ways }, all] = await Promise.all([known(owner), linesOf(db(), owner)]),
    now = new Date(),
    from = {
      at: now.toISOString(),
      by: asked.signed ? ('signed' as const) : ('typed' as const),
      said: its.said.slice(0, MOST_FACT),
      job: id,
    }
  return {
    ...its,
    all,
    now,
    from,
    remembers: ways.remembers,
    isAmbiguous: (called: string) => all.filter(isPerson).filter((one) => isSamePerson(called, one)).length > 1,
  }
}
export type About = Awaited<ReturnType<typeof aboutNow>>
export const CHOOSE = { tells: { did_not_work: 'There is more than one person by that name. Ask which one.' } }

/** Runs one of the three. Their word is asked for where it needs one, and only then it's kept. */
export const asWish = (wishes: (args: Args, about: About) => Wish) => async (job: Working, call: Call, args: Args) => {
  const wish = wishes(args, await aboutNow(job))
  if ('tells' in wish) return job.back(call, wish.tells)
  if (wish.asks) {
    const theySay = await mayI(job, call, wish.asks.says, wish.asks.yes)
    if (theySay !== 'yes') return theySay === 'no'
  }
  await thingsOf(job.row.owner).save(wish.changes)
  job.memory = undefined
  return job.back(call, wish.done)
}
