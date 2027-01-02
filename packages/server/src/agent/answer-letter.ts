// Somebody's letter lies open, and what they signed is their answer to it. Our own code makes the steps that always belong to it: read the letter again, put the answer on a card, and when they say so, what it's about into their calendar.
// All are ordinary steps in what was heard, so what may be done, the files and the card go the same way as everything else. Only for more than that somebody has to think.
import { MOST_OF_THEIRS } from '@kakite/core/cards/card'
import type { Written } from '@kakite/core/asking/writing'
import { intoCalendar } from '@kakite/core/day/into-calendar'
import type { WhichLetter } from '@kakite/core/inbox/thread'
import { askedIn } from '@kakite/core/inbox/what-they-ask'
import { withoutCodes } from '@kakite/core/inbox/codes'
import { whomIn, wordsIn } from '@kakite/core/inbox/who-wrote'
import { calledAs, firstName } from '@kakite/core/memory/who'
import { partIsForIt, passesOn } from '@kakite/core/sentence/an-order'
import type { Connected } from '../apps/connected.ts'
import { READERS } from '../inbox/read.ts'
import { write } from '../writing.ts'
import { ourCall } from './as-tools.ts'
import { cameOf } from './heard.ts'
import { endsHere, putCall, putIn, showsItsMissing } from './into-calendar.ts'
import type { Working } from './working.ts'

/** Our own names for the two, so a job that's picked up again knows how far it was. */
const OPENS = 'letter-opens',
  ANSWERS = 'letter-answers'
/** They disconnected it while it lay open. */
export const NOT_CONNECTED = 'That account isn’t connected any more. You can connect it again under Apps.'
/** From here on it's the brain's. */
const NOT_ONLY_AN_ANSWER =
  'They signed this while that conversation lay open in front of them, so it’s about it. If part of it is an answer to whoever wrote there, answer in that conversation. Only the words in it that are for them go into the answer.'

/** For a chat it has to ask twice: what stands there, and who that is. */
const opensAs = (i: number) => (i ? `${OPENS}-${i + 1}` : OPENS)

/** Says if there's more to do. Nothing at all when it isn't an answer, or not only one: then the brain goes on. */
export async function answersLetter(job: Working): Promise<boolean | undefined> {
  const { letter } = job.row.from
  if (!letter || letter.invite || job.heard.some(({ content }) => content === NOT_ONLY_AN_ANSWER)) return undefined
  // They said something more, or want something back. That's a talk about it.
  if (job.row.saidSince.length || job.row.undoing.length) return goesFurther(job)
  const at = job.apps.find(({ id }) => id === letter.at),
    reader = at && READERS[at.app]
  if (!reader) return job.stuck(NOT_CONNECTED)
  if (!job.heard.some(({ call_id: id }) => id === OPENS)) {
    const says = letter.again ? 'Read what you wrote' : 'Read what they wrote'
    await job.save(job.hear(...reader.open(letter.thread).map((call, i) => ourCall(opensAs(i), call, says, at))))
    return true
  }
  const isWritten = job.heard.some(({ call_id: id }) => id === ANSWERS),
    put = putIn(job)
  if (!isWritten && !put) return answers(job, letter, at)
  const went = cameOf(job.heard, ANSWERS) as { waiting_for_their_yes?: true; goes_by_itself?: true } | undefined
  if (isWritten && !went?.waiting_for_their_yes && !went?.goes_by_itself) return goesFurther(job)
  if (put === 'not') {
    if (!isWritten) return goesFurther(job)
    await showsItsMissing(job)
  }
  return endsHere(job)
}

async function answers(job: Working, { thread, again, offered }: WhichLetter, at: Connected) {
  const reader = READERS[at.app]!,
    opened = reader.open(thread).map((_, i) => cameOf(job.heard, opensAs(i))),
    { about, said } = reader.said(opened, at.as.who),
    last = said.findLast(({ isMachine }) => !isMachine),
    to = last && whomIn(last),
    letter = wordsIn({ said }) || last?.words
  if (!to || !letter) return goesFurther(job)
  // Nobody answered them, so what lies there are their own words.
  const isOwn = last.isMine === true
  if (again && !isOwn) return job.stuck(`${calledAs(firstName(to.name))} has answered meanwhile.`)
  const { asked, from } = job.row,
    /** These very words, and nothing in them is for Kakite. */
    isSame = again === 'same' || Boolean(offered?.some(({ words }) => words === asked)),
    order = isSame
      ? undefined
      : intoCalendar(
          asked,
          { now: Date.now(), zone: from.zone },
          isOwn ? undefined : { words: letter, about, at: last.at, isLater: said.length > 1, name: to.name },
        ),
    puts = order?.put && (await putCall(job, order.put))
  // Never to them as it stands, when a part of it was for Kakite.
  if (order && !puts) return goesFurther(job)
  if (puts && !order?.rest) {
    await job.save(job.hear(puts))
    return true
  }
  const its = isSame
      ? { words: asked, left: [] }
      : await wordsFor(job, order?.rest ?? asked, { letter, isOwn, isAgain: again === true }),
    reply = its && reader.reply(thread, its.words, to)
  if (!reply) return goesFurther(job)
  const call = ourCall(
    ANSWERS,
    {
      ...reply,
      args: {
        ...reply.args,
        ...(!isOwn && { kakite_theirs: askedIn(letter, MOST_OF_THEIRS) }),
        ...(about && { kakite_about: about }),
      },
    },
    isOwn ? `Ask ${to.name} again` : `Answer ${to.name}`,
    at,
  )
  await job.save((now) => ({
    ...job.hear(...(puts ? [puts] : []), call)(now),
    ...(its.left.length && { shows: { says: `Without ${its.left.map((one) => `“${one}”`).join(' and ')}.` } }),
  }))
  return true
}

/** What they typed goes as it stands, and nobody has to think for it. Signed, it's put into sentences. Nothing when they want more than an answer. Pressed “Ask again”, it takes somebody who writes: it's asked in the language of the first time, and says what that was about. */
export async function wordsFor(
  job: Working,
  asked: string,
  { letter, isOwn, isAgain }: { letter: string; isOwn: boolean; isAgain: boolean },
): Promise<Pick<Written, 'words' | 'left'> | undefined> {
  const { from } = job.row
  if (!isAgain && !from.signed && !partIsForIt(asked) && !passesOn(asked)) return { words: asked, left: [] }
  const its = await write(job.asker, {
    words: asked,
    wants: isOwn ? 'again' : 'reply',
    selected: { words: withoutCodes(letter), canChange: false },
    ...(!from.signed && !isAgain && { tidy: 'nothing' }),
  })
  return its.is === 'more' ? undefined : its
}

async function goesFurther(job: Working) {
  await job.save(job.hear({ role: 'developer', content: NOT_ONLY_AN_ANSWER }))
  return undefined
}
