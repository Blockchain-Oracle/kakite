// What is asked of their apps: which action could do it, in which of their accounts, and then doing it.
import { asFault, Fault } from '@kakite/core/faults'
import { fileNameOf, typeOf } from '@kakite/core/kept/file'
import { setTimeout as after } from 'node:timers/promises'
import { filesOf } from '../files.ts'
import { actionName, asAction, runThere, SignedOut } from '../own-app.ts'
import { actionOf, carry, filesIn, find, run, type Action, type Ran } from './composio.ts'
import { type Connected } from './connected.ts'
import { alone, doorOf, itIsBroken, saysIt } from './row.ts'

const WORDS = /[\p{L}\p{N}]{3,}/gu,
  MOST_FROM_OWN = 12,
  FEW = 15
const wordsIn = (text: string) =>
  new Set(
    (text.toLowerCase().replaceAll('_', ' ').match(WORDS) ?? []).map((word) => word.replace(/(?:ing|es|s|e)$/, '')),
  )
/** The service can't search in an app they added, so we do: by the words both have. A small one comes along whole. */
async function findInOwn(one: Connected, goals: string[]): Promise<Action[]> {
  const { can } = await saysIt(one.id),
    all = can.map((its) => asAction(one.app, its))
  if (all.length <= FEW) return all
  const wanted = wordsIn(goals.join(' ')),
    score = ({ name, description }: Action) =>
      [...wordsIn(`${name} ${description}`)].filter((word) => wanted.has(word)).length
  return all
    .map((action) => ({ action, fits: score(action) }))
    .filter(({ fits }) => fits > 0)
    .toSorted((a, b) => b.fits - a.fits)
    .slice(0, MOST_FROM_OWN)
    .map(({ action }) => action)
}

/** Actions in their own apps that could do this. One app that doesn't answer doesn't take the others with it. */
export async function findIn(apps: Connected[], goals: string[]): Promise<Action[]> {
  const work = apps.filter((one) => one.works),
    carried = work.flatMap(({ there, app, account }) => (account ? [{ there, app, account }] : []))
  // What they connected as a guest belongs to another name there, so it's asked for by itself.
  const asked = [
    ...[...Map.groupBy(carried, ({ there }) => there).values()].map((all) => find(all, goals)),
    ...work.filter((one) => one.isOwn).map((one) => findInOwn(one, goals)),
  ]
  const got = await Promise.allSettled(asked)
  if (got.length && got.every(({ status }) => status === 'rejected')) throw (got[0] as PromiseRejectedResult).reason
  const all = got.flatMap((one) => (one.status === 'fulfilled' ? one.value : []))
  return all.filter(({ name }, i) => all.findIndex((one) => one.name === name) === i)
}

/** The action itself, and in which of their apps it can be done: one, or two when they have two accounts there. */
export async function whereIs(
  apps: Connected[],
  name: string,
): Promise<{ action: Action; at: Connected[] } | undefined> {
  const own = apps.find((one) => one.isOwn && name.startsWith(`${one.app}_`))
  if (own) {
    const its = own.works ? (await saysIt(own.id)).can.find((one) => actionName(own.app, one.name) === name) : undefined
    return its && { action: asAction(own.app, its), at: [own] }
  }
  const action = await actionOf(name).catch((error) => {
      if (error instanceof Fault && (error.cause as { code?: string } | undefined)?.code !== '404') throw error
      return undefined
    }),
    at = apps.filter(({ app, isOwn: own_ }) => !own_ && app === action?.app)
  return action && at.length ? { action, at } : undefined
}
/** They've said that this only looks, and not a word of it has changed since. */
export const isTrusted = (one: Connected, action: Action) => Object.values(one.trusts).includes(action.print)

/** The files that go along, by their own names here. They're brought there now, and not before. */
async function withFiles(
  person: string,
  name: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const action = await actionOf(name),
    its = Object.entries(filesIn(action)).filter(
      ([input]) => args[input] !== undefined && args[input] !== null && args[input] !== '',
    )
  const bring = async (id: unknown) => {
    const { file, bytes } = await filesOf(person).part(String(id), 'whole')
    return carry({ name: fileNameOf(file), type: typeOf(file.kind), bytes }, action)
  }
  const brought = await Promise.all(
    its.map(async ([input, many]) => {
      const all = await Promise.all([args[input]].flat().map(bring))
      return [input, many === 'several' ? all : all[0]] as const
    }),
  )
  return { ...args, ...Object.fromEntries(brought) }
}

/** Bringing them there has its own time. A card would say "I'm not sure" before the app was even asked, and then they'd send it twice. */
const BRINGS_WITHIN_MS = 30_000
const inTime = <T>(work: Promise<T>) =>
  Promise.race([
    work,
    after(BRINGS_WITHIN_MS, undefined, { ref: false }).then((): never => {
      throw new Fault('apps-down')
    }),
  ])

/** Does it, with exactly this account. When they turn out to be signed out there, that's written down at once. */
export async function runIn(person: string, one: Connected, name: string, args: Record<string, unknown>): Promise<Ran> {
  let given = args
  // Nothing was begun yet, so it's certain that nothing happened.
  if (!one.isOwn)
    try {
      given = await inTime(withFiles(person, name, args))
    } catch (error) {
      return {
        worked: false,
        why: asFault(error).code === 'not-yours' ? 'That file isn’t there any more.' : asFault(error).says,
        certain: true,
      }
    }
  const ran = one.isOwn
    ? await runOwn(one, name, args)
    : one.account
      ? await run({ there: one.there, app: one.app, account: one.account }, name, given)
      : { worked: false as const, why: 'That app isn’t connected.', certain: true, broken: true }
  if (!ran.worked && ran.broken) await itIsBroken(one.id, one.account)
  return ran
}
async function runOwn({ id, app }: Connected, name: string, args: Record<string, unknown>): Promise<Ran> {
  try {
    const its = (await saysIt(id)).can.find((one) => actionName(app, one.name) === name)
    return its
      ? await alone(id, (row) => runThere(doorOf(row), its.name, args))
      : { worked: false, why: 'It can’t do that any more.', certain: true }
  } catch (error) {
    if (error instanceof SignedOut)
      return { worked: false, why: 'They were signed out there.', certain: true, broken: true }
    throw error
  }
}
