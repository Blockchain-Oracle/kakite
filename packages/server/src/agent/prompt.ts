// What the brain is told before every thought: the rules, what's true for this person right now, and everything it can ask for.
// Nothing in here may move for no reason. OpenAI reads what's the same as last time for a twentieth of the price.
import { Ability, deedOf } from '@kakite/core/deeds/index'
import { DUE_KINDS, dueAt, isDueKind, leftOf } from '@kakite/core/kept/due'
import { saysEvery } from '@kakite/core/kept/every'
import { isLookout, lookoutOf } from '@kakite/core/kept/lookout'
import { isRoutine, routineOf } from '@kakite/core/kept/routine'
import type { Body, Kind } from '@kakite/core/kept/thing'
import { and, eq, inArray } from 'drizzle-orm'
import { type Connected } from '../apps/connected.ts'
import { whereIs } from '../apps/asking-them.ts'
import { db } from '../db/index.ts'
import { things } from '../db/schema.ts'
import { nowThere } from '../apps/what-came-back.ts'
import { HOW } from '../ai/job-rules.ts'
import { toldAlong } from '../memory.ts'
import type { Item, Tool } from '../openai.ts'
import { asTool, ofDevice, web, withOurs } from './as-tools.ts'
import { strings } from './tool.ts'
import { forTheOtherOne, goOnIn } from './tools/go-on-in.ts'
import { ALWAYS } from './tools/index.ts'
import { lookOnTheWeb } from './tools/look-on-the-web.ts'
import { readAFile } from './tools/read-a-file.ts'
import { whereFor } from './where-to.ts'
import type { Working } from './working.ts'

/** Everything it has to know that isn't said in the job itself. It stays the same for as long as it can, so it's only paid for once. */
export async function rulesFor(job: Working): Promise<string> {
  const { from, madeAt } = job.row,
    day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: from.zone }).format(
      madeAt,
    )
  const has = await job.remembers(),
    taught = (await kept(job, 'trick')).map(({ words, body }) => `- "${(body as Body<'trick'>).name}": ${words}`)
  return [
    HOW,
    `\nAsked on ${day}, in the time zone ${from.zone}. That's also roughly where they are.`,
    job.asker.name ? `Their name: ${job.asker.name}.` : '',
    job.apps.length
      ? `Their connected apps. Searching finds actions in these and no others:\n${job.apps.map(told).join('\n')}`
      : "They haven't connected any app yet, so searching for actions finds nothing.",
    from.can.length
      ? 'The actions that start with "here_" are done on the computer in front of them. Each one that changes something there can be put back.'
      : "You can't change anything on the computer or phone they're using, so say that when it's what they want, and how they can do it themselves in one line.",
    job.texts.names.length
      ? `Texts they saved, by name: ${job.texts.names.map((name) => `[[${name}]]`).join(', ')}.`
      : '',
    job.texts.words.length
      ? `Names and words they use, spelled right: ${job.texts.words
          .slice(0, 100)
          .map(({ word }) => word)
          .join(', ')}.`
      : '',
    taught.length ? `What they taught you. When they sign the name, do all of it:\n${taught.join('\n')}` : '',
    job.texts.hide(toldAlong(has, whereFor(job.apps, from.can))),
  ]
    .filter(Boolean)
    .join('\n')
}

/** What's different in every round comes behind all that was said. Before it, everything after it would be read anew each time. */
export async function rightNow(job: Working): Promise<Item[]> {
  const all = (await kept(job, ...DUE_KINDS, 'routine', 'lookout')).flatMap((one) => {
    if (isLookout(one))
      return [
        `- you tell them ${lookoutOf(one).every ? 'every time' : 'when'} this one writes: "${one.words}" (id ${one.id})`,
      ]
    if (isRoutine(one)) {
      const { every, paused } = routineOf(one)
      return [
        `- you do this again and again${paused ? ', paused now' : ''}: "${one.words}" (id ${one.id}): ${saysEvery(every)}`,
      ]
    }
    if (!isDueKind(one)) return []
    const { id, kind, words } = one,
      at = dueAt(one)
    if (kind === 'timer')
      return [`- timer${words && ` "${words}"`} (id ${id}): ${Math.round(leftOf(one) / 1_000)} seconds left`]
    return at ? [`- ${kind}${words && ` "${words}"`} (id ${id}): ${nowThere(new Date(at), job.row.from.zone)}`] : []
  })
  return all.length
    ? [
        {
          role: 'developer',
          content: `Their timers, alarms, reminders and what you look out for right now:\n${all.join('\n')}`,
        },
      ]
    : []
}
const kept = (job: Working, ...kinds: Kind[]) =>
  db()
    .select()
    .from(things)
    .where(and(eq(things.owner, job.row.owner), inArray(things.kind, kinds), eq(things.gone, false)))

export async function toolsFor(job: Working): Promise<Tool[]> {
  const { from } = job.row,
    known = (
      await Promise.all(
        from.known.map((name) =>
          whereIs(
            job.apps.filter(({ works }) => works),
            name,
          ).catch(() => undefined),
        ),
      )
    ).flatMap((one) => (one ? [one.action] : []))
  const local = (await withOurs(known)).map((action) => asTool(action, job.apps))
  const tools: Tool[] = [
    ...local,
    ...ALWAYS.filter((one) => one !== goOnIn || !job.isTalk).map(({ schema }) => schema),
    readAFile.schema,
    ...(from.about && !job.isTalk ? [forTheOtherOne.schema] : []),
    ...from.can
      .flatMap((name) => Ability.safeParse(name).data ?? [])
      .filter((name) => !deedOf(name).byRule)
      .map(ofDevice),
    ...(job.apps.length
      ? [
          {
            type: 'tool_search',
            execution: 'client',
            description: `Find actions in their connected apps: ${[...new Set(job.apps.map(({ name }) => name))].join(', ')}.`,
            parameters: {
              type: 'object',
              properties: {
                goals: {
                  ...strings,
                  description: 'Each thing you want to do, in plain words, with the name of the app. Nothing private.',
                },
              },
              required: ['goals'],
              additionalProperties: false,
            },
          },
        ]
      : []),
    job.row.readOthers ? lookOnTheWeb.schema : web(job),
  ]
  // These are lookup examples. They have no reason to use the desktop,
  // unrelated apps, files or the web.
  return from.example ? [...local, ...tools.filter((tool) => tool.type === 'tool_search')] : tools
}

/** One of their apps, for the clever part. */
const told = ({ app, name, label, hasTwin, works, uses, isOwn: isTheirs }: Connected) =>
  `- ${name}${hasTwin ? `, the account "${label}"` : ` ("${name}")`}${works ? '' : `: signed out there, so use connect_app with "${app}" first`}${uses.length ? `. They use it for: ${uses.join('; ')}` : ''}${isTheirs ? '. They added it themselves, and nobody has checked what it says about itself' : ''}`
