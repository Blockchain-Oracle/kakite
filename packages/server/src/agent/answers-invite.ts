// Somebody asked them to come, and they pressed or signed what they say to it. Our own code makes the steps: look at it as it stands right now, and put the yes or the no on a card for whoever asked. Any other words go to that person as an email, because a calendar has no place for them.
import { isCalendar } from '@kakite/core/day/event'
import { MOST_OF_THEIRS } from '@kakite/core/cards/card'
import { isMail } from '@kakite/core/apps/app'
import { SAID_TO_IT } from '@kakite/core/day/invite-answers'
import { Fault } from '@kakite/core/faults'
import { firstName } from '@kakite/core/memory/who'
import { againIn } from '../apps/as-it-is.ts'
import type { Connected } from '../apps/connected.ts'
import { ownIn } from '../apps/what-came-back.ts'
import { answersIn } from '../day/writes.ts'
import { newEmail } from '../inbox/new-email.ts'
import { FREE } from '../kept/jobs.ts'
import type { Item } from '../openai.ts'
import { inviteIn, type Invite } from './an-invite.ts'
import { wordsFor } from './answer-letter.ts'
import { ourCall } from './as-tools.ts'
import { cameOf } from './heard.ts'
import { endsHere } from './into-calendar.ts'
import type { Working } from './working.ts'

/** Our own names for the two, so a job that's picked up again knows how far it was. */
const OPENS = 'invite-opens',
  SAYS = 'invite-says'
/** From here on it's the brain's. */
const NOT_ONLY_AN_ANSWER =
  'They said this while that invitation in their calendar lay open in front of them, so it’s about it. If part of it is a yes or a no, answer the invitation itself. Only the words in it that are for whoever invited them go to that person.'

/** Says if there's more to do. Nothing at all when no invitation lay open, or it takes somebody who thinks. */
export async function answersInvite(job: Working): Promise<boolean | undefined> {
  const { letter } = job.row.from,
    invite = letter?.invite
  if (!letter || !invite || job.heard.some(({ content }) => content === NOT_ONLY_AN_ANSWER)) return undefined
  if (job.row.saidSince.length || job.row.undoing.length) return goesFurther(job)
  const at = job.apps.find(({ id }) => id === letter.at),
    inside = invite.inside ?? 'primary'
  if (!at || !isCalendar(at.app)) throw new Fault('not-yours')
  if (!job.heard.some(({ call_id: id }) => id === OPENS)) {
    const { reads } = againIn(at.app, invite.one, { calendar_id: inside })!
    await job.save(job.hear(ourCall(OPENS, reads, 'Look at the invitation', at)))
    return true
  }
  if (job.heard.some(({ call_id: id }) => id === SAYS)) {
    const went = cameOf(job.heard, SAYS) as { waiting_for_their_yes?: true; goes_by_itself?: true } | undefined
    return went?.waiting_for_their_yes || went?.goes_by_itself ? endsHere(job) : goesFurther(job)
  }
  // As it stands right now, and by the code it has in what was heard.
  const [opened] = ownIn(cameOf(job.heard, OPENS)),
    its = opened === undefined ? undefined : inviteIn(job, opened)
  if (!its) return stays(job, `${at.name} doesn’t show me that invitation right now.`, { again: true })
  // Nobody says yes to another hour than the one they saw.
  if (its.isGone) return stays(job, `${firstName(its.by.name)} called it off.`)
  if (Date.parse(its.at) !== Date.parse(invite.start))
    return stays(job, `${firstName(its.by.name)} moved it meanwhile.`)
  const isAll = letter.thread !== invite.one,
    call = invite.says
      ? ourCall(
          SAYS,
          answersIn(at.app, { id: (isAll && its.series) || its.id, inside, says: invite.says }),
          SAID_TO_IT[invite.says],
          at,
        )
      : await writes(job, its, at)
  if (!call) return goesFurther(job)
  await job.save(job.hear(call))
  return true
}

/** Their own words, from the mailbox that belongs to that calendar. Without one somebody has to think how they get there. */
async function writes(job: Working, { by, about, asks }: Invite, calendar: Connected): Promise<Item | undefined> {
  const all = job.apps.filter(({ app, works, may }) => isMail(app) && works && may.others !== 'never'),
    mail = all.find(({ as }) => as.who !== null && as.who === calendar.as.who) ?? all[0],
    its =
      mail && by.address
        ? await wordsFor(job, job.row.asked, { letter: asks, isOwn: false, isAgain: false })
        : undefined,
    email = its && newEmail(mail!.app, { to: by.address!, about: about || asks.replace(/\.$/, ''), words: its.words })
  return (
    email &&
    ourCall(
      SAYS,
      { ...email, args: { ...email.args, kakite_theirs: asks.slice(0, MOST_OF_THEIRS) } },
      `Write to ${by.name}`,
      mail!,
    )
  )
}

/** Nothing was answered, and they see why. */
async function stays(job: Working, says: string, more: { again?: true } = {}) {
  await job.save(() => ({ stands: more.again ? 'stuck' : 'done', shows: { says, ...more }, ...FREE }))
  return false
}
async function goesFurther(job: Working) {
  await job.save(job.hear({ role: 'developer', content: NOT_ONLY_AN_ANSWER }))
  return undefined
}
