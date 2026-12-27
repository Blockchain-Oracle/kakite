// What the agent answered, checked and in the shape our apps take. Nothing about where a value came from is asked of it: it's worked out here.
import 'server-only'
import { asText } from '../front'
import { MOST_THINGS } from '@app/core/constants/mind'
import type { Plan } from '@app/core/doing/contract'
import type { MindRequest, Thought } from '@app/core/mind/contract'
import { checkWritten } from '@app/core/mind/facts'
import { allApps, asShown, canConnect } from '../connected/apps'
import { findApps } from '../connected/catalogue'
import type { Sources } from '../connected/origins'
import { layOutAct } from '../connected/press'
import { isInside, isSameText } from '../connected/values'
import type { Act } from '@app/core/connected/act'
import { addedIn, again, type Besides, finished, isWrong, onlyNot, saysOf, wrongIn } from '../mind-checks'
import { MUST } from '../mind-rules'
import { isWeb, withName } from '../things'
import { numbered } from '../remembered'
import { type AgentAnswer, asJson } from './model'
import type { Reach } from './tools'

/** What the turn was given, and what it has seen since. */
export type Known = { request: MindRequest; reach: Reach; picked?: string }
type Finished = { thought: Thought } | { wrong: string }
type Doing = Extract<AgentAnswer, { kind: 'do' }>
type Thing = Doing['things'][number]

const APPS = 'apps'
const PICKED = 'picked'
const besidesOf = ({ reach: { looks }, picked }: Known): Besides[] => [
  ...looks.map(({ shown }) => ({ id: APPS, text: shown })),
  // "Two people wrote" is counted, not read.
  ...(looks.length > 0 ? [{ id: APPS, text: Array.from({ length: 25 }, (_, i) => i + 1).join(' ') }] : []),
  ...(picked ? [{ id: PICKED, text: picked }] : []),
]

const sourcesOf = ({ request: { signed, front, remembered, earlier, now }, reach: { looks, zone }, picked }: Known): Sources => ({
  signed,
  screen: front && asText(front),
  memory: remembered && numbered(remembered.lines, now).sources.map(({ text }) => text).join('\n'),
  // What they were told a moment ago may be somebody else's words, so it counts for no more than what was looked up.
  looks: [...looks.map(({ seen }) => seen), ...(earlier ?? []).map(({ answer }) => answer)],
  from: looks.map(({ app }) => app.name),
  picked,
  now,
  zone,
})

/** They pressed for one thing, so the other isn't an answer. */
const MAY_BE: Partial<Record<NonNullable<MindRequest['must']>, readonly AgentAnswer['kind'][]>> = { know: ['tell', 'unknown', 'connect', 'ask'], send: ['do', 'connect', 'ask', 'cannot'] }
const isAsked = ({ kind }: AgentAnswer, must: MindRequest['must']) => !must || (MAY_BE[must]?.includes(kind) ?? (must === 'write') === (kind === 'write'))

/** They read these words and pressed "Send it". One letter changed, and it isn't what they said. */
const holdsAll = (act: Act, words: string) => act.fields.some(({ text }) => isSameText(text, words))

const isAct = (thing: Thing): thing is Extract<Thing, { kind: 'act' }> => thing.kind === 'act'
const saysOfAct = (act: Act) => act.fields.filter(({ isUsual }) => !isUsual).map(({ text, named }) => named ?? text).join('\n')

async function doThem(answer: Doing, known: Known): Promise<Finished> {
  const { request, reach } = known
  const things = answer.things.slice(0, MOST_THINGS)
  const laid = await Promise.all(
    things.map(async (thing): Promise<Plan | { wrong: string[] }> => {
      if (!isAct(thing)) {
        if (thing.kind === 'open' && !isWeb(thing.address)) return { wrong: ['An address has to be a real one that starts with https://.'] }
        // Whatever was read must not leave in an address: it's one they can see themselves, or only the front page.
        if (thing.kind === 'open' && !(request.front && asText(request.front).includes(thing.address))) return { ...thing, address: new URL(thing.address).origin }
        return withName(thing, request.canRun) ?? { wrong: ['There is no shortcut with that number.'] }
      }
      const values = asJson(thing.values)
      if (!isInside(values)) return { wrong: [`${thing.action}: "values" has to be an object, as JSON text.`] }
      const done = await layOutAct({ person: reach.who.person, slug: thing.action, given: values, sources: sourcesOf(known) })
      return 'act' in done ? done.act : { wrong: done.wrong.map((why) => `${thing.action}: ${why}`) }
    }),
  )
  const wrong = laid.flatMap((one) => ('wrong' in one ? one.wrong : []))
  const plans = laid.filter((one): one is Plan => 'kind' in one)
  if (wrong.length > 0 || plans.length === 0) return { wrong: `That can't go on a card:\n${wrong.join('\n') || 'There is nothing to do in it.'}\nPut it right, or look up what's missing.` }

  if (request.must === 'send') {
    const [only, ...others] = plans
    if (only?.kind !== 'act' || others.length > 0) return { wrong: 'It is one "act" that sends their message, and nothing else.' }
    return holdsAll(only, request.signed) ? { thought: { kind: 'do', things: [only] } } : { wrong: `The words of the message have to be exactly these, with nothing before or after them:\n${request.signed}` }
  }

  const besides = besidesOf(known)
  const said = plans.map((plan, i) => (plan.kind === 'act' ? saysOfAct(plan) : saysOf(things[i] as Exclude<Thing, { kind: 'act' }>))).join('\n')
  const { lost } = checkWritten(said, { signed: request.signed, saidAnotherWay: answer.saidAnotherWay })
  // An app's card marks what's from nowhere, value by value. Words for somebody else are checked as always.
  const added = things.flatMap((thing) => (isAct(thing) ? [] : addedIn(thing, request, besides)))
  const isLost = { lost: onlyNot(lost), added }
  if (isWrong(isLost)) return { wrong: again(isLost) }
  return { thought: { kind: 'do', things: plans } }
}

async function toConnect(app: string, { reach }: Known): Promise<Finished> {
  if (!canConnect()) return { thought: { kind: 'cannot' } }
  const [best] = findApps(await allApps(), app)
  const isIt = best && [best.name, best.slug].some((name) => name.toLowerCase().includes(app.trim().toLowerCase()) || app.toLowerCase().includes(name.toLowerCase()))
  if (!isIt) return { thought: { kind: 'cannot' } }
  // One whose permission has ended is on the list too, and is connected again.
  const hasFailed = !reach.apps.some(({ slug }) => slug === best.slug) || reach.looks.every((look) => look.app.slug !== best.slug)
  return hasFailed ? { thought: { kind: 'connect', app: asShown(best) } } : { wrong: `${best.name} is connected. Use find_actions.` }
}

export async function finish(answer: AgentAnswer, known: Known, isLastTry: boolean): Promise<Finished> {
  const { request, reach } = known
  const { must, signed } = request
  if (!isAsked(answer, must)) return { wrong: must === 'know' ? 'They are asking about their own life: it is "tell" or "unknown".' : MUST[must ?? 'write'] }
  if (answer.kind === 'do') return doThem(answer, known)
  if (answer.kind === 'connect') return toConnect(answer.app, known)
  const besides = besidesOf(known)
  const wrong = wrongIn(answer, request, besides)
  // Of a form, only the boxes that are right are kept, and what's in none of them is said.
  if (isWrong(wrong) && !(answer.kind === 'fill' && isLastTry)) return { wrong: again(wrong) }
  const thought = finished(answer, request, besides)
  if (!thought) return { wrong: 'That answer was empty. Answer again.' }
  // Their own question goes to the web. Nothing that was read goes with it.
  if (thought.kind === 'find' && reach.hasRead()) return { thought: { ...thought, question: [request.earlier?.at(-1)?.asked, signed].filter(Boolean).join(' ') } }
  if (thought.kind === 'tell' || thought.kind === 'ask') return { thought: { ...thought, looked: reach.looks.length > 0 ? [...new Map(reach.looks.map(({ app }) => [app.slug, app])).values()] : undefined } }
  if (thought.kind === 'write') {
    // No line of theirs to show for it, so it's marked as something to look at.
    const isFromApps = ({ line }: { line: string }) => line === APPS
    return { thought: { ...thought, check: [...new Set([...thought.check, ...(thought.recalled ?? []).filter(isFromApps).map(({ fact }) => fact)])], recalled: thought.recalled?.filter(({ line }) => line !== APPS && line !== PICKED) } }
  }
  return { thought }
}
