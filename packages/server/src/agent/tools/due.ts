// Sets a timer, an alarm or a reminder, changes one, or takes it away. A plain sentence never comes this far: `core/sentence` has read it already. This is for "an hour before my flight" and "ten minutes more".
import { madeBy } from '@kakite/core/deeds/index'
import { LONGEST_TIMER_MS } from '@kakite/core/deeds/time'
import { DUE_KINDS, everyOf, isDueKind } from '@kakite/core/kept/due'
import { atHourOf } from '@kakite/core/kept/every'
import { MOST_NAME, nextOf } from '@kakite/core/kept/thing'
import { momentThere } from '@kakite/core/zones'
import { z } from 'zod'
import { nowThere } from '../../apps/what-came-back.ts'
import { dueOf, takeAway } from '../../due.ts'
import { answer } from '../../kept/jobs.ts'
import { asChange, thingsOf } from '../../things.ts'
import { text, tool } from '../tool.ts'

const NAMED = {
  timer: 'Timer',
  alarm: 'Alarm',
  reminder: 'Reminder',
  routine: 'What came again',
  lookout: 'Looking out',
}
const Takes = z.object({
  is: z.enum(DUE_KINDS).catch('timer'),
  id: z.string().catch(''),
  seconds: z.number().catch(0),
  at: z.string().catch(''),
  name: z.string().catch(''),
  stop: z.boolean().catch(false),
})

export const due = tool({
  name: 'set_a_time',
  description:
    'Set a timer, an alarm or a reminder, or change one. Kakite shows it on their screen when it’s time. "is": a timer is a length, an alarm is a clock time, a reminder is something they have to do. "id" is empty for a new one. "seconds": only for a timer, from now. "at": for the other two, the day and time where they are, like "2026-12-31T09:00". "name": for a reminder the thing itself, as they would read it: "Call Mum". For the others what it’s for, or empty. "stop": take it away. Something you have to do yourself at that time isn’t a reminder: that’s come_back_later.',
  takes: {
    is: { type: 'string', enum: DUE_KINDS },
    id: text,
    seconds: { type: 'integer' },
    at: text,
    name: text,
    stop: { type: 'boolean' },
  },
  looks: false,
  run: async (job, call, args) => {
    const { owner } = job.row,
      { zone } = job.row.from,
      { is, id, seconds, at, name, stop } = Takes.parse(args),
      now = Date.now()
    const had = id ? await dueOf(owner, id) : undefined
    if (stop || id) {
      if (!had) return job.back(call, { did_not_work: 'There is no such one.' })
      if (stop) {
        await takeAway(owner, id)
        await job.step(
          call.call_id,
          { says: `${had.words || NAMED[had.kind]}, taken away`, stands: 'done' },
          job.hear(answer(call, { done: true, id })),
        )
        return true
      }
    }
    if (had && !isDueKind(had))
      return job.back(call, { did_not_work: 'This can only be taken away. Then they can ask for it anew.' })
    const every = had && everyOf(had),
      kind = had?.kind ?? is,
      moment = kind === 'timer' ? undefined : momentThere(at, zone),
      called = (name.trim() || had?.words || '').slice(0, MOST_NAME)
    if (kind === 'timer' ? seconds <= 0 || seconds * 1_000 > LONGEST_TIMER_MS : !moment || moment.getTime() <= now)
      return job.back(call, {
        did_not_work: `A timer is between a second and a day, and anything else is for a time that's still to come. It's ${nowThere(new Date(now), zone)} there now.`,
      })
    if (kind === 'reminder' && !called) return job.back(call, { did_not_work: 'Say what they have to do.' })
    const fresh = madeBy(
      kind,
      kind === 'timer'
        ? { seconds, name: called }
        : {
            at: every ? atHourOf(every, moment!, zone) : moment!.toISOString(),
            ...(kind === 'alarm' ? { name: called } : { what: called }),
          },
      { now, zone },
    )!
    const change = had ? nextOf(asChange(had), { words: fresh.words, body: fresh.body }) : fresh
    await thingsOf(owner).save([change])
    await job.step(
      call.call_id,
      {
        says: called || NAMED[kind],
        stands: 'done',
        due: change.id,
        ...(moment && { when: moment.toISOString() }),
        // One that was there before isn't ours to take away.
        ...(!had && { canUndo: true }),
      },
      job.hear(answer(call, { done: true, id: change.id })),
    )
    return true
  },
})
