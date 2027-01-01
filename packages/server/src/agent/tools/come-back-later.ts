// Stops for now, and goes on by itself later.
import { momentThere } from '@kakite/core/zones'
import { nowThere } from '../../apps/what-came-back.ts'
import { answer, FREE, LATER } from '../../kept/jobs.ts'
import { isStrange } from '../around.ts'
import { text, tool } from '../tool.ts'

const A_DAY_MS = 86_400_000,
  SOONEST_BACK_MS = 50_000,
  LATEST_BACK_MS = 60 * A_DAY_MS

export const comeBackLater = tool({
  name: 'come_back_later',
  description:
    'Stop for now, and go on by yourself later: at a time they said, or when something can only be looked at again then. It works with everything closed. "at": the day and time where they are, like "2026-12-31T09:00", or empty. "minutes": from now, or 0. "what": what you do then, for them to read.',
  takes: { at: text, minutes: { type: 'integer' }, what: text },
  looks: false,
  ends: 'asks',
  run: async (job, call, args) => {
    const { zone } = job.row.from,
      minutes = Number(args.minutes) || 0,
      now = Date.now(),
      at = String(args.at ?? '') ? momentThere(String(args.at), zone) : new Date(now + minutes * 60_000),
      what = String(args.what ?? '').trim()
    if (isStrange(job, what))
      return job.back(call, { did_not_work: 'There is an address in it that nobody gave you. Leave that out.' })
    if (!at || !what || at.getTime() < now + SOONEST_BACK_MS || at.getTime() > now + LATEST_BACK_MS)
      return job.back(call, {
        did_not_work: `Say when, between a minute and ${LATEST_BACK_MS / A_DAY_MS} days from now, and what you do then. It's ${nowThere(new Date(now), zone)} there now.`,
      })
    await job.save((row) => ({
      stands: 'waits',
      wakesAt: at,
      shows: {},
      steps: [
        ...row.steps.filter((step) => !step.id.startsWith(LATER)),
        { id: `${LATER}${call.call_id}`, says: what, stands: 'waits', looks: true },
      ],
      ...job.hear(answer(call, { you_go_on_by_yourself: nowThere(at, zone), with: what }))(row),
      ...FREE,
    }))
    return false
  },
})
