// Goes on with a job. The brain thinks and asks for steps, and our own code decides which of them may just be done, does them, and tells it what came of it.
import type { Ability } from '@kakite/core/deeds/index'
import { THE_WEB } from '@kakite/core/kept/job'
import { MICROS_IN_A_DOLLAR } from '@kakite/core/limits'
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { findIn } from '../apps/asking-them.ts'
import { answerIn } from '../apps/what-came-back.ts'
import { answer, endsAs, FREE, isCall, notDone, openCalls, type Call } from '../kept/jobs.ts'
import type { Item } from '../openai.ts'
import { answersLetter } from './answer-letter.ts'
import { answersInvite } from './answers-invite.ts'
import { allowed, lookInApp, planOf } from './app-action.ts'
import { asTool, withoutOurs, withOurs } from './as-tools.ts'
import { ASKED } from './ask-them.ts'
import { changeInApp } from './change-in-app.ts'
import { putsInCalendar } from './into-calendar.ts'
import { movesInCalendar } from './moves-in-calendar.ts'
import { argsOf } from './heard.ts'
import { onDevice } from './on-device.ts'
import { rightNow, rulesFor, toolsFor } from './prompt.ts'
import { isToldToPutBack, putBack } from './put-back.ts'
import { putsAway } from './puts-away.ts'
import { cameFrom, recalled, waitsForThem } from './the-answer.ts'
import { HERE } from './tool.ts'
import type { Working } from './working.ts'
import { writesTo } from './writes-to.ts'

/** For one request. Then it says how far it got, and offers to go on. */
const MOST_ROUNDS = 25,
  MOST_MS = 600_000,
  MOST_MICROS = MICROS_IN_A_DOLLAR
/** Held for one round, while it goes on. What it didn't cost goes back. */
const A_ROUND_MICROS = 300_000

/** One thought, or everything it asked for with the last one. Says if there's more to do. */
export async function next(job: Working): Promise<boolean> {
  if (job.row.undoing.length && !(await putBack(job))) return false
  const calls = openCalls(job.heard)
  if (calls.length) return act(job, calls)
  // What our own code can do comes before anybody thinks.
  const ours =
    (await putsAway(job)) ??
    (await answersInvite(job)) ??
    (await answersLetter(job)) ??
    (await writesTo(job)) ??
    (await putsInCalendar(job)) ??
    (await movesInCalendar(job))
  if (ours !== undefined) return ours
  const { rounds } = job.row,
    tookMs = job.row.tookMs + job.unsaved.ms,
    micros = job.row.micros + job.unsaved.micros
  if (rounds >= MOST_ROUNDS || tookMs >= MOST_MS || micros >= MOST_MICROS) {
    await job.save(() => ({
      stands: 'stuck',
      shows: { says: 'That’s getting big. Go on?', again: true, isBig: true },
      undoing: [],
      ...FREE,
    }))
    return false
  }
  const began = Date.now()
  if (job.row.saidSince.length)
    await job.save((now) => ({
      heard: [...now.heard, ...now.saidSince.map((words) => ({ role: 'user', content: job.texts.hide(words) }))],
      saidSince: [],
    }))
  return job.paid(A_ROUND_MICROS, async (cost) => {
    const [rules, tools, last] = await Promise.all([rulesFor(job), toolsFor(job), rightNow(job)]),
      told = job.heard
    const output = await job.thinks({
      input: [
        { role: 'developer', content: rules },
        ...told.map((item) =>
          item.role === 'user' || item.role === 'developer' || typeof item.content === 'string'
            ? { ...item, content: job.hidden(item.content) }
            : item,
        ),
        ...last,
      ],
      tools,
      cost,
    })
    const isEnd = !output.some(isCall),
      { says, links } = answerIn(output),
      { micros: more, ms } = job.unsaved,
      searched = output.filter(({ type }) => type === 'web_search_call')
    await job.save((now) => ({
      heard: [...now.heard, ...output],
      rounds: now.rounds + 1,
      ...(searched.length && {
        steps: [
          ...now.steps,
          { id: newId(), says: 'Looking on the web', stands: 'done' as const, looks: true, source: THE_WEB },
        ],
      }),
      micros: now.micros + more,
      tookMs: now.tookMs + ms + Date.now() - began,
      // They said something while it was thinking, or want something back that it hasn't heard of yet. So this isn't the end.
      ...(isEnd &&
        !now.saidSince.length &&
        (!now.undoing.length || isToldToPutBack(told, now.undoing)) && {
          stands: endsAs(now),
          undoing: [],
          shows: { says: job.texts.fill(says), ...cameFrom(job, now, output, links), ...recalled(job, says) },
          ...FREE,
        }),
    }))
    job.unsaved = { micros: 0, ms: 0 }
    return job.row.stands === 'going'
  })
}

/** Looking is done all at once. What changes something goes one after the other, in its order, and a question comes last. */
async function act(job: Working, calls: Call[]): Promise<boolean> {
  const began = Date.now()
  try {
    await job.remembers()
    const looks = await Promise.all(calls.map(async (call) => ({ call, only: await onlyLooks(job, call) })))
    const heard = await Promise.all(looks.filter(({ only }) => only).map(async ({ call }) => look(job, call)))
    if (heard.length)
      await job.save((now) => ({
        ...job.hear(...heard.map(({ item }) => item))(now),
        ...(heard.some(({ isPrivate }) => isPrivate) && { readOthers: true }),
      }))
    const rest = looks
      .filter(({ only }) => !only)
      .map(({ call }) => call)
      .toSorted((a, b) => comesLast(job, a) - comesLast(job, b))
    for (const [i, call] of rest.entries()) {
      // They said something meanwhile, and that may change everything. So it hears that first. What was begun, or asked, has to end the way it was.
      if (
        job.row.saidSince.length &&
        !waitsForThem(job, call) &&
        !job.row.steps.some(({ id }) => id === call.call_id || id === `${ASKED}${call.call_id}`)
      ) {
        await job.save(
          job.hear(...notDone(rest.slice(i), 'They said something meanwhile. Read that first. This has NOT happened.')),
        )
        return true
      }
      if (!(await change(job, call))) return false
    }
    return true
  } finally {
    job.unsaved.ms += Date.now() - began
  }
}
const comesLast = (job: Working, call: Call) =>
  job.own(call.name)?.ends === 'answers' ? 2 : Number(waitsForThem(job, call))

/** It just looks, and nobody has to be asked. */
async function onlyLooks(job: Working, call: Call) {
  const own = job.own(call.name)
  if (call.type === 'tool_search_call' || own?.looks) return true
  if (own || call.name.startsWith(HERE)) return false
  const plan = await planOf(job, call).catch(() => undefined)
  return plan !== undefined && plan.kind.is === 'reads' && allowed(job, plan, 'go') === 'always'
}

async function look(
  job: Working,
  call: Call,
): Promise<{
  item: Item
  /** From now on something in here is theirs alone, or was written by others. */ isPrivate?: boolean
}> {
  if (call.type === 'tool_search_call') {
    const goals = z.array(z.string()).catch([]).parse(argsOf(call).goals),
      actions = await withOurs(await findIn(job.apps, goals))
    // Whoever made an app they added wrote these words, and nobody has checked them.
    return {
      item: {
        type: 'tool_search_output',
        execution: 'client',
        call_id: call.call_id,
        status: 'completed',
        tools: actions.map((action) => ({ ...asTool(action, job.apps), defer_loading: true })),
      },
      isPrivate: actions.some(({ app }) => job.apps.some((one) => one.isOwn && one.app === app)),
    }
  }
  const own = job.own(call.name)
  if (own?.looks)
    return { item: answer(call, await own.run(job, call, withoutOurs(argsOf(call)))), isPrivate: own.isPrivate }
  const { output, isPrivate } = await lookInApp(job, call)
  return { item: answer(call, output), ...(isPrivate && { isPrivate }) }
}

/** Says if it can go on. It can't while somebody has to answer first. */
async function change(job: Working, call: Call): Promise<boolean> {
  const all = argsOf(call),
    own = job.own(call.name)
  if (own && !own.looks) return own.run(job, call, withoutOurs(all))
  if (call.name.startsWith(HERE))
    return onDevice(job, call, call.name.slice(HERE.length) as Ability, withoutOurs(all), String(all.kakite_says || ''))
  return changeInApp(job, call)
}
