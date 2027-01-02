// What they do with a job: ask, say more, stop, take back, throw away. And what their computer says about its part of it.
import { deedOf, isInAWindow } from '@kakite/core/deeds/index'
import type { Holds } from '@kakite/core/deeds/pressing'
import { Fault } from '@kakite/core/faults'
import { BY_THEM, fileNameOf } from '@kakite/core/kept/file'
import { DEVICE_ANSWERS_WITHIN_MS, isOpen, MOST_DOING, type Job, type ToJobs } from '@kakite/core/kept/job'
import { saysEvery } from '@kakite/core/kept/every'
import { routineOf } from '@kakite/core/kept/routine'
import { givesSecret } from '@kakite/core/memory/never'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import { and, eq, inArray, sql } from 'drizzle-orm'
import {
  NOT_AN_ORDER,
  onceOf,
  whatItWrote,
  whatTheyGave,
  whatTheySee,
  whatWasBefore,
} from '../agent/what-comes-along.ts'
import { onePressLeft } from '../cards/one-press-left.ts'
import { emptyCard, newCard } from '../cards/row.ts'
import { db, type Tx } from '../db/index.ts'
import { cards, fileBytes, files, jobs, people, things } from '../db/schema.ts'
import type { Item } from '../openai.ts'
import {
  type Row,
  type Change,
  erasedJob,
  asJob,
  hasRead,
  openCalls,
  notDone,
  THEY_STOPPED,
  type Turn,
  inTurn,
  FREE,
  without,
  isAtIt,
  goOn,
  saidMore,
  endsAs,
  stoppedSays,
} from './jobs.ts'
import { routineIn } from './routines.ts'

export const jobsOf = (whose: string) => ({
  /** What they do with a job, on any device. It says how it stands now. */
  async do(asked: ToJobs): Promise<Job[]> {
    return inTurn(whose, async (turn) => {
      const { me, tx, of, write, add } = turn,
        person = me.id
      /** One more that's going on. A guest's three count here too, for something new. */
      const mayGoOn = async (isNew: boolean) => {
        if (isNew && me.guest && me.worked >= FREE_BEFORE_SIGN_IN) throw new Fault('sign-in-first')
        if ((await tx.$count(jobs, and(eq(jobs.owner, person), eq(jobs.stands, 'going')))) >= MOST_DOING)
          throw new Fault('too-many-jobs')
        if (isNew)
          await tx
            .update(people)
            .set({ worked: me.worked + 1 })
            .where(eq(people.id, person))
      }
      if (asked.do === 'ask') {
        const [before] = await tx.select().from(jobs).where(eq(jobs.id, asked.id))
        // The same one, sent twice because the answer got lost.
        if (before) {
          if (before.owner !== person) throw new Fault('not-yours')
          return [asJob(before)]
        }
        // What they signed is a note first, and that one was counted, or refused. It isn't two things because it became a job. Only once for each note.
        const { note } = asked,
          isCounted = Boolean(
            note &&
            (await tx.$count(
              things,
              and(eq(things.id, note), eq(things.owner, person), eq(things.kind, 'note'), eq(things.gone, false)),
            )) &&
            !(await tx.$count(jobs, and(eq(jobs.owner, person), sql`${jobs.from} ->> 'note' = ${note}`))),
          )
        await mayGoOn(!isCounted)
        const {
            id,
            words,
            device,
            can,
            zone,
            about,
            signed,
            file,
            typed,
            picked,
            letter,
            writes,
            puts,
            sweeps,
            seen,
            unkept,
          } = asked,
          its = typed ?? picked,
          saw = whatTheyGave(asked),
          routine = asked.routine ? await routineIn(turn, asked.routine) : undefined,
          [other] = about
            ? await tx
                .select()
                .from(jobs)
                .where(and(eq(jobs.id, about), eq(jobs.owner, person), eq(jobs.gone, false)))
            : []
        return [
          asJob(
            await add({
              id,
              asked: words,
              from: {
                device,
                can,
                zone,
                known: [],
                ...(isCounted && { note }),
                ...(routine && { routine: routine.id }),
                ...(asked.example && { example: asked.example }),
                ...((unkept || [words, its, writes?.words].some((one) => one && givesSecret(one))) && { unkept: true }),
                ...(signed && { signed: 1 }),
                ...(its && { typed: its }),
                ...(saw.length && { saw }),
                ...(file && { file }),
                ...(letter && { letter }),
                ...(writes && { writes }),
                ...(puts && { puts }),
                ...(sweeps && { sweeps }),
                ...(other && { about: other.id, ...(seen !== undefined && { seen }) }),
              },
              heard: [
                ...whatWasBefore(other, asked),
                ...(file ? await theFile(tx, person, file) : []),
                ...whatTheySee(asked),
                ...whatItWrote(asked),
                ...(routine
                  ? onceOf({ words: routine.words, its: routineOf(routine), isFirst: true })
                  : [{ role: 'user', content: words }]),
              ],
              ...(routine && {
                steps: [
                  {
                    id: `again:${routine.id}`,
                    says: saysEvery(routineOf(routine).every),
                    stands: 'done',
                    due: routine.id,
                    canUndo: true,
                  },
                ],
              }),
              readOthers: Boolean(its || asked.sees || asked.selected || file || (other && hasRead(other))),
            }),
          ),
        ]
      }
      const row = await of(asked.id)
      if (row.gone && asked.do !== 'drop') throw new Fault('job-over')
      if (asked.do === 'say') {
        if (asked.as && row.from.said === asked.as) return [asJob(row)]
        if (row.stands !== 'going') await mayGoOn(!isOpen(row))
        const more = saidMore(row, asked.words, { signed: asked.signed ? 1 : 0, seen: asked.seen }),
          from = {
            ...(more.from ?? row.from),
            ...(asked.as && { said: asked.as }),
            ...(givesSecret(asked.words) && { unkept: true as const }),
          }
        return [asJob(await write(row.id, { ...more, from }))]
      }
      if (asked.do === 'go on') {
        if (row.stands !== 'stuck' && row.stands !== 'asking') return [asJob(row)]
        await mayGoOn(false)
        return [asJob(await write(row.id, goOn(row)))]
      }
      if (asked.do === 'drop') return [asJob(isOpen(row) ? row : await dropNow(turn, row))]
      if (asked.do === 'unkept')
        return [asJob(row.from.unkept ? row : await write(row.id, { from: { ...row.from, unkept: true } }))]
      if (asked.do === 'stop') return [asJob(isOpen(row) || row.shows.isBig ? await stop(turn, row, person) : row)]
      if (asked.do === 'undo') {
        const which = row.steps
          .filter(({ id, canUndo, stands }) => canUndo && stands === 'done' && (!asked.step || id === asked.step))
          .map(({ id }) => id)
        return [
          asJob(
            which.length
              ? await write(row.id, { ...goOn(row), undoing: [...new Set([...row.undoing, ...which])] })
              : row,
          ),
        ]
      }
      const { wants } = row.shows
      if (!wants || wants.call !== asked.call) throw new Fault('job-over')
      const its = (to: Partial<Row['steps'][number]>) =>
        row.steps.map((step) => (step.id === asked.call ? { ...step, ...to } : step))
      if (asked.do === 'begin') {
        const [step] = row.steps.filter(({ id }) => id === asked.call)
        if (!isOpen(row) || step?.stands !== 'waits') throw new Fault('job-over')
        return [
          asJob(
            await write(row.id, {
              steps: its({ stands: 'doing' }),
              heldUntil: new Date(Date.now() + DEVICE_ANSWERS_WITHIN_MS + (deedOf(wants.does).within ?? 0)),
            }),
          ),
        ]
      }
      // It tells how it went, also when they've pressed Stop meanwhile.
      const { call, said, worked, undo, holds, isShut } = asked,
        taken = call.startsWith(UNDO_CALL) ? call.slice(UNDO_CALL.length) : undefined
      if (taken !== undefined) return [asJob(await write(row.id, putBackThere(row, taken, worked, said)))]
      const does = wants.does,
        reads = deedOf(does).reads ? { readOthers: true } : {}
      // All that's left there is one press, and that waits for a yes like everything else others will see. After Stop nothing may lie there for one.
      if (worked && holds && isInAWindow(does) && row.stands === 'going')
        return [asJob(await itWaitsThere(turn, row, holds, call))]
      // Nobody has answered the call yet. So whoever asked the computer looks at it once more, and knows another way.
      if (isShut && does === 'write_there' && row.stands === 'going')
        return [
          asJob(
            await write(row.id, {
              shows: without(row.shows, 'wants'),
              ...FREE,
              steps: its({ stands: 'no', dropped: true }),
            }),
          ),
        ]
      const isDone = worked && !holds,
        steps = its({ stands: isDone ? 'done' : 'no', ...(undo && { canUndo: true }) })
      return [
        asJob(
          await write(row.id, {
            shows: { ...without(row.shows, 'wants'), ...(row.stands === 'stopped' && { says: stoppedSays(steps) }) },
            ...FREE,
            steps,
            heard: [
              ...row.heard,
              {
                type: 'function_call_output',
                call_id: call,
                output: JSON.stringify(isDone ? { done: said } : { could_not: holds ? THEY_STOPPED : said }),
              },
            ],
            ...(undo && { undoes: { ...row.undoes, [call]: undo } }),
            ...reads,
          }),
        ),
      ]
    })
  },
})

async function itWaitsThere({ tx, next, write }: Turn, row: Row, holds: Holds, call: string) {
  const { card, after } = onePressLeft(row, holds, call),
    [made] = await tx
      .insert(cards)
      .values(newCard(row.owner, next(), card))
      .returning({ id: cards.id })
  return write(row.id, { shows: without(row.shows, 'wants'), ...FREE, ...after(made!.id) })
}

/** Nothing more is begun, and what it had ready for a yes goes with it. All in one step, so nothing can be made ready in between. What's halfway still says how it ended. */
export async function stop({ tx, next, write }: Turn, row: Row, person: string) {
  const waits = await tx
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(eq(cards.owner, person), eq(cards.group, row.id), inArray(cards.stands, ['waiting', 'counting', 'not-sent'])),
    )
  for (const { id } of waits)
    await tx
      .update(cards)
      .set({ stands: 'gone', leavesAt: null, n: next(), stoodAt: new Date() })
      .where(eq(cards.id, id))
  const { wants } = row.shows,
    busy = isAtIt(row).map(({ id }) => id),
    thrown = waits.map(({ id }) => id)
  const steps = row.steps.filter(
    ({ id, stands, looks, card }) =>
      busy.includes(id) || (card ? !thrown.includes(card) : stands !== 'waits' && !(looks && stands === 'doing')),
  )
  return write(row.id, {
    stands: 'stopped',
    wakesAt: null,
    steps,
    shows: { says: stoppedSays(steps), ...(wants && busy.includes(wants.call) && { wants }) },
    saidSince: [],
    undoing: [],
    ...(!busy.length && FREE),
    heard: [
      ...row.heard,
      ...notDone(
        openCalls(row.heard).filter(({ call_id: id }) => !busy.includes(id)),
        THEY_STOPPED,
      ),
    ],
  })
}

/** Their computer put something back, or couldn't. When that was all of it, it's over, and nobody has to think about it. */
function putBackThere(row: Row, taken: string, worked: boolean, said: string): Change {
  const undoing = row.undoing.filter((id) => id !== taken),
    isAll = row.stands === 'going' && !undoing.length && !row.saidSince.length,
    [its] = row.steps.filter(({ id }) => id === taken)
  const steps = row.steps
    .filter(({ id }) => id !== `${UNDO_CALL}${taken}`)
    .map((step) => (step.id === taken && worked ? { ...step, stands: 'undone' as const, canUndo: false } : step))
  // Its own words say it best: one of two windows can have been moved since, and that one stays.
  const says = isAll
    ? worked
      ? `${said || 'It’s back'}.`
      : `I couldn’t put it back. ${said}`
    : row.stands === 'stopped'
      ? stoppedSays(steps)
      : undefined
  return {
    undoing,
    steps,
    ...FREE,
    shows: { ...without(row.shows, 'wants'), ...(says && { says }) },
    ...(isAll && { stands: endsAs(row) }),
    heard: [
      ...row.heard,
      ...(isAll ? notDone(openCalls(row.heard), THEY_STOPPED) : []),
      {
        role: 'developer',
        content: `They pressed Undo, and "${its?.says ?? 'that'}" ${worked ? `was put back: ${said}` : `could not be put back: ${said}`}.`,
      },
    ],
  }
}
/** Putting something back on a device is a step of its own, and only as long as it goes on. */
export const UNDO_CALL = 'undo:'

/** A file of theirs that was in front of them, and how it looks. */
async function theFile(tx: Tx, person: string, id: string): Promise<Item[]> {
  const [row] = await tx
    .select({ file: files, picture: fileBytes.picture })
    .from(files)
    .innerJoin(fileBytes, eq(fileBytes.id, files.id))
    .where(and(eq(files.id, id), eq(files.owner, person), eq(files.gone, false)))
  if (!row) return []
  const {
    file: { name, kind, asked, open, number, job, step, outOf },
    picture,
  } = row
  const others =
    number === null
      ? []
      : await tx
          .select({ id: files.id, number: files.number, name: files.name })
          .from(files)
          .where(and(eq(files.owner, person), eq(files.job, job), eq(files.step, step), eq(files.gone, false)))
          .orderBy(files.number)
  return [
    {
      role: 'developer',
      content: `In front of them is a file ${outOf ? `that was attached to something in their ${outOf}, and that you got out` : 'you made for them'} (id ${id}). They asked: "${asked}".${open.length ? ` Still open in it: ${open.join(', ')}.` : ''}${step === BY_THEM ? ' Since then they changed it themselves, in its own app. What they did stays.' : ''} "It" and "this" are that file. If they want something about it to be different, use make_file with that id in "changes", and leave the rest of it as it is.${others.length > 1 ? ` They can pick from ${others.length}, and this is number ${number}: ${others.map((one) => `${one.number} is ${one.id} ("${one.name}")`).join(', ')}.` : ''}`,
    },
    { role: 'user', content: `What that file is called. ${NOT_AN_ORDER}: "${fileNameOf({ name, kind })}"` },
    ...(picture
      ? [
          {
            role: 'user',
            content: [
              { type: 'input_text', text: `How its first page looks. ${NOT_AN_ORDER}.` },
              {
                type: 'input_image',
                image_url: `data:image/jpeg;base64,${picture.toString('base64')}`,
                detail: 'high',
              },
            ],
          },
        ]
      : []),
  ]
}

/** Thrown away. One they didn't want kept takes what came of it along: the letter is where it went, and nowhere here. */
async function dropNow({ tx, next, write }: Turn, row: Row) {
  const its = row.from.unkept
    ? await tx
        .select({ id: cards.id })
        .from(cards)
        .where(and(eq(cards.group, row.id), inArray(cards.stands, ['sent', 'left', 'unsure', 'gone'])))
    : []
  for (const { id } of its)
    await tx
      .update(cards)
      .set({ ...emptyCard(), stands: 'gone', n: next(), stoodAt: new Date() })
      .where(eq(cards.id, id))
  return write(row.id, erasedJob(row))
}
/** They put it away, or their device never said so. Something of it that still waits for them holds it up. */
const UNKEPT_STAYS = '1 hour',
  MOST_UNKEPT = 200
export async function dropUnkept() {
  const over = await db()
    .select({ id: jobs.id, owner: jobs.owner })
    .from(jobs)
    .where(
      and(
        eq(jobs.gone, false),
        sql`${jobs.from} ->> 'unkept' = 'true'`,
        inArray(jobs.stands, ['done', 'stopped', 'stuck']),
        sql`${jobs.stoodAt} < now() - ${UNKEPT_STAYS}::interval`,
        sql`not exists (select 1 from ${cards} where ${cards.group} = ${jobs.id} and ${cards.stands} in ('waiting', 'counting', 'sending', 'not-sent'))`,
      ),
    )
    .limit(MOST_UNKEPT)
  for (const { id, owner } of over)
    await inTurn(owner, async (turn) => {
      const row = await turn.of(id)
      if (!isOpen(row) && !row.gone) await dropNow(turn, row)
    }).catch(() => {}) // Signed in meanwhile, or gone. The next look finds it.
}
