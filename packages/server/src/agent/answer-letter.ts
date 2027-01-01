// Somebody's letter lies open, and what they signed is their answer to it. Our own code makes the two steps that always belong to it: read the letter again, and put the answer on a card.
// Both are ordinary steps in what was heard, so what may be done, the files and the card go the same way as everything else. Only for more than an answer somebody has to think.
import { MOST_OF_THEIRS } from '@kakite/core/cards/card'
import { Fault } from '@kakite/core/faults'
import type { Written } from '@kakite/core/asking/writing'
import type { WhichLetter } from '@kakite/core/inbox/thread'
import { askedIn } from '@kakite/core/inbox/what-they-ask'
import { whomIn, wordsIn } from '@kakite/core/inbox/who-wrote'
import { partIsForIt } from '@kakite/core/sentence/an-order'
import type { Connected } from '../apps/connected.ts'
import { READERS } from '../inbox/read.ts'
import { endsAs, FREE } from '../kept/jobs.ts'
import type { Item } from '../openai.ts'
import { write } from '../writing.ts'
import { readIn } from './heard.ts'
import type { Working } from './working.ts'

/** Our own names for the two, so a job that's picked up again knows how far it was. */
const OPENS = 'letter-opens',
  ANSWERS = 'letter-answers'
/** From here on it's the brain's. */
const NOT_ONLY_AN_ANSWER =
  'They signed this while that conversation lay open in front of them, so it’s about it. If part of it is an answer to whoever wrote there, answer in that conversation. Only the words in it that are for them go into the answer.'

const ours = (id: string, { name, args }: { name: string; args: Item }, says: string, { label }: Connected): Item => ({
  type: 'function_call',
  call_id: id,
  name,
  arguments: JSON.stringify({ kakite_says: says, kakite_account: label, ...args }),
})
/** For a chat it has to ask twice: what stands there, and who that is. */
const opensAs = (i: number) => (i ? `${OPENS}-${i + 1}` : OPENS)
const cameOf = (job: Working, id: string) => {
  const its = job.heard.find((one) => one.type === 'function_call_output' && one.call_id === id)
  return its && readIn([its])[0]
}

/** Says if there's more to do. Nothing at all when it isn't an answer, or not only one: then the brain goes on. */
export async function answersLetter(job: Working): Promise<boolean | undefined> {
  const { letter } = job.row.from
  if (!letter || job.heard.some(({ content }) => content === NOT_ONLY_AN_ANSWER)) return undefined
  // They said something more, or want something back. That's a talk about it.
  if (job.row.saidSince.length || job.row.undoing.length) return goesFurther(job)
  const at = job.apps.find(({ id }) => id === letter.at),
    reader = at && READERS[at.app]
  if (!reader) throw new Fault('not-yours')
  if (!job.heard.some(({ call_id: id }) => id === OPENS)) {
    const says = letter.again ? 'Read what you wrote' : 'Read what they wrote'
    await job.save(job.hear(...reader.open(letter.thread).map((call, i) => ours(opensAs(i), call, says, at))))
    return true
  }
  if (!job.heard.some(({ call_id: id }) => id === ANSWERS)) return answers(job, letter, at)
  const went = cameOf(job, ANSWERS) as { waiting_for_their_yes?: true; goes_by_itself?: true } | undefined
  if (!went?.waiting_for_their_yes && !went?.goes_by_itself) return goesFurther(job)
  await job.save((now) => (now.saidSince.length || now.undoing.length ? {} : { stands: endsAs(now), ...FREE }))
  return job.row.stands === 'going'
}

async function answers(job: Working, { thread, again }: WhichLetter, at: Connected) {
  const reader = READERS[at.app]!,
    opened = reader.open(thread).map((_, i) => cameOf(job, opensAs(i))),
    { about, said } = reader.said(opened, at.as.who),
    last = said.findLast(({ isMachine }) => !isMachine),
    to = last && whomIn(last),
    letter = wordsIn({ said }) || last?.words
  if (!to || !letter) return goesFurther(job)
  // Nobody answered them, so what lies there are their own words.
  const isOwn = last.isMine === true,
    its = await wordsFor(job, letter, { isOwn, isAgain: again === true }),
    reply = its && reader.reply(thread, its.words, to)
  if (!reply) return goesFurther(job)
  const call = ours(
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
    ...job.hear(call)(now),
    ...(its.left.length && { shows: { says: `Without ${its.left.map((one) => `“${one}”`).join(' and ')}.` } }),
  }))
  return true
}

/** What they typed goes as it stands, and nobody has to think for it. Signed, it's put into sentences. Nothing when they want more than an answer. Pressed “Ask again”, it takes somebody who writes: it's asked in the language of the first time, and says what that was about. */
async function wordsFor(
  job: Working,
  letter: string,
  { isOwn, isAgain }: { isOwn: boolean; isAgain: boolean },
): Promise<Pick<Written, 'words' | 'left'> | undefined> {
  const { asked, from } = job.row
  if (!isAgain && !from.signed && !partIsForIt(asked)) return { words: asked, left: [] }
  const its = await write(job.asker, {
    words: asked,
    wants: isOwn ? 'again' : 'reply',
    selected: { words: letter, canChange: false },
    ...(!from.signed && !isAgain && { tidy: 'nothing' }),
  })
  return its.is === 'more' ? undefined : its
}

async function goesFurther(job: Working) {
  await job.save(job.hear({ role: 'developer', content: NOT_ONLY_AN_ANSWER }))
  return undefined
}
