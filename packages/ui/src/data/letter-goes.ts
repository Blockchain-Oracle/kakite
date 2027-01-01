// Somebody's name is on your words. From then on it's asked for like everything else: who that is, where you write to them, and then the card that waits for your yes.
import { newJob } from '@kakite/core/kept/job'
import type { Body, Change } from '@kakite/core/kept/thing'
import { dayOf, timeOf } from '@kakite/core/when'
import { begin, whenJob } from '../engine/jobs.ts'
import { asDeleted, type Making } from './making.ts'

/** `to` is how they said it, such as "my sister on WhatsApp". The words go out exactly as they stand there. `starts` is there when somebody has to know which signing it came from. */
export async function letterGoes(
  { engine, save }: Pick<Making, 'engine' | 'save'>,
  letter: Change,
  to: string,
  starts: Starts = (words, how) => begin(engine, words, how),
): Promise<string> {
  const isHere = engine.me.whileHere(),
    hasCard = ({ id }: { id: string }) => engine.things.jobNow(id)?.steps.some(({ card }) => card) ?? false
  const id = await starts(`Send this to ${to}.`, { id: newJob(), note: letter.id, picked: letter.words, to })
  // The card has the words now, so they aren't in the Library twice. Came nothing of it, they're still there.
  void whenJob(engine, id, (job) => hasCard(job) || (job.stands !== 'going' && job.stands !== 'asking')).then((job) => {
    if (job && hasCard(job) && isHere()) void save(asDeleted(letter)).catch(() => {})
  })
  return id
}
export type Starts = (words: string, how: { id: string; note: string; picked: string; to: string }) => Promise<string>

/* ---------- where it stands ---------- */

type Went = NonNullable<Body<'note'>['went']>
/** "To Maya", or that it's a message when nobody was named. Nothing at all for a note to themselves. */
export const toWhom = ({ to }: Pick<Body<'note'>, 'to'>) =>
  to === undefined ? undefined : to ? `To ${to}` : 'A message'
const HOW = { given: 'Handed over', copied: 'Copied', typed: 'Typed in' } satisfies Record<Went['how'], string>
/** What Kakite knows about it, and no more than that. */
export const howItWent = ({ at, how }: Went) =>
  `${HOW[how]} ${dayOf(at) === 'Today' ? '' : `${dayOf(at)} `}at ${timeOf(at)}`
