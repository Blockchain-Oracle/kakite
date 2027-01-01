// The one way to a person's connected apps: which they are, whose account it is there, whether it works, and what may just be done in it.
// We keep this list ourselves. The service that carries them forgets one that broke, and then nobody could say so.
import { createHash, randomBytes } from 'node:crypto'
import { setTimeout as after } from 'node:timers/promises'
import {
  CAME_BACK,
  MOST_USES,
  permissions,
  type Answered,
  type App,
  type MayDo,
  type ToApps,
} from '@kakite/core/apps/app'
import { asFault, Fault } from '@kakite/core/faults'
import { fileNameOf, typeOf } from '@kakite/core/kept/file'
import { USUAL_WAYS } from '@kakite/core/ways'
import { and, eq, inArray, isNotNull, lt, lte, ne, or, sql } from 'drizzle-orm'
import {
  actionOf,
  allBroken,
  appOf,
  carry,
  filesIn,
  find,
  giveBack,
  isGoogles,
  isThem,
  MOST_OF_ONE,
  run,
  signInTo,
  standsHow,
  whoIn,
  type Action,
  type Ran,
} from './apps.ts'
import { askedTooOften } from './asks.ts'
import { itBroke } from './broke.ts'
import { db } from './db/index.ts'
import { connected, givenBack, jobs, people } from './db/schema.ts'
import { nowOf } from './turn.ts'
import { env } from './env.ts'
import { filesOf } from './files.ts'
import { goOn, inTurn, type Turn } from './jobs.ts'
import {
  actionName,
  asAction,
  cameBack,
  giveBackThere,
  goTo,
  look,
  runThere,
  SignedOut,
  type Keys,
  type Met,
} from './own-app.ts'
import { seal, unseal } from './seal.ts'

type Row = typeof connected.$inferSelect
type To = Partial<Omit<Row, 'id' | 'owner' | 'n'>>

const DAY_MS = 24 * 3_600_000
/** Google ends it by itself after six months, and doesn't say when that is. */
const GOOGLE_LASTS_MS = 180 * DAY_MS
/** For signing in there, also with a code by email on the way. */
const LINK_LASTS_MS = 30 * 60_000
const MOST_APPS = 60,
  OFTEN = { window: 600, max: 60 }

const hostOf = (address: string) => new URL(address).host
/** A stranger can call itself "Gmail". So wherever its name is said, where it really is stands beside it. */
const nameOf = ({ name, address }: Pick<Row, 'name' | 'address'>) =>
    address ? `${name.slice(0, LONGEST_OWN_NAME)} (${hostOf(address)})` : name,
  LONGEST_OWN_NAME = 40
export function asApp({
  id,
  n,
  app,
  name,
  who,
  called,
  stands,
  may,
  uses,
  address,
  does,
  trusts,
  endsAt,
  stoodAt,
  gone,
}: Row): App {
  return {
    id,
    n,
    app,
    name,
    stands,
    may: permissions(may),
    uses,
    stoodAt: stoodAt.toISOString(),
    ...(who && { who }),
    ...(called && { called }),
    ...(endsAt && { ends: endsAt.toISOString() }),
    ...(gone && { gone }),
    ...(address && {
      host: hostOf(address),
      does: does.map(({ name: its, says, print, changes, looks }) => ({
        name: its,
        says,
        print,
        ...(trusts[its] && (trusts[its] === print ? { trusted: true } : { changed: true })),
        ...(changes && { changes }),
        ...(looks && { looks }),
      })),
    }),
  }
}

/* ---------- for somebody who works on a job ---------- */

/** One they can use right now, or could if they signed in again. */
export type Connected = {
  id: string
  n: number
  app: string
  name: string
  /** What it's called when they have two: "Work". */ label: string
  hasTwin: boolean
  works: boolean
  expires?: number
  may: MayDo
  uses: string[]
  isOwn: boolean
  there: string
  account: string | null
  address: string | null
  trusts: Record<string, string>
  /** As whom they're signed in, so a card can tell if that has changed. `at` is this one sign-in, for an app that doesn't say who. */ as: As
}
export type As = { who: string | null; at: string }
export async function connectedOf(person: string): Promise<Connected[]> {
  const [[who], rows] = await Promise.all([
    db()
      .select({ ways: people.ways })
      .from(people)
      .where(eq(people.id, nowOf(person))),
    db()
      .select()
      .from(connected)
      .where(
        and(
          eq(connected.owner, nowOf(person)),
          eq(connected.gone, false),
          inArray(connected.stands, ['works', 'broken']),
        ),
      )
      .orderBy(connected.madeAt),
  ])
  const every = { ...USUAL_WAYS.apps, ...who?.ways.apps }
  const labels: string[] = []
  /** The clever part chooses between two by these, so no two are the same. */
  const labelOf = (row: Row) => {
    const says = row.called ?? row.who ?? nameOf(row),
      label = labels.includes(says) ? `${says} (${labels.length + 1})` : says
    labels.push(label)
    return label
  }
  return rows
    .map((row) => ({ row, label: labelOf(row) }))
    .map(({ row, row: { id, app, stands, may, uses, there, account, address, trusts, who: as, stoodAt }, label }) => ({
      id,
      n: row.n,
      ...(row.endsAt && { expires: row.endsAt.getTime() }),
      app,
      name: nameOf(row),
      label,
      hasTwin: rows.some((one) => one.app === app && one.id !== id),
      works: stands === 'works',
      may: permissions({ ...every, ...may }),
      uses,
      isOwn: address !== null,
      there,
      account,
      address,
      trusts,
      as: { who: as, at: account ?? stoodAt.toISOString() },
    }))
}
/** The very account it was when the card was made, also when they had to sign in once more since. */
export const isStillAs = ({ as: now }: Connected, then: As) =>
  now.at === then.at || (now.who !== null && now.who === then.who)

const keysOf = ({ keys, id }: Pick<Row, 'keys' | 'id'>): Keys => (keys ? (JSON.parse(unseal(keys, id)) as Keys) : {})
const BACK = () => `${env.address}${CAME_BACK}`
const doorOf = (row: Pick<Row, 'id' | 'app' | 'keys' | 'address'>) => ({
  address: row.address!,
  keys: keysOf(row),
  back: BACK(),
  save: async (its: Keys) => {
    const keys = seal(JSON.stringify(its), row.id),
      kept = await db()
        .update(connected)
        .set({ keys })
        .where(
          and(
            eq(connected.id, row.id),
            eq(connected.gone, false),
            or(ne(connected.stands, 'off'), isNotNull(connected.link)),
          ),
        )
        .returning({ id: connected.id })
    // They disconnected it while it was getting a new key. That one goes straight back.
    if (!kept.length) await db().insert(givenBack).values({ of: row.id, app: row.app, address: row.address, keys })
  },
})

/** One after the other for each of them: two at once would both get a new key, and an app may only take the newest. */
const inside = new Map<string, Promise<unknown>>()
async function alone<T>(id: string, work: (row: Row) => Promise<T>): Promise<T> {
  const before = inside.get(id) ?? Promise.resolve()
  const mine = before
    .catch(() => {})
    .then(async () => {
      const [row] = await db()
        .select()
        .from(connected)
        .where(and(eq(connected.id, id), eq(connected.gone, false)))
      if (!row?.address) throw new SignedOut()
      return work(row)
    })
  inside.set(id, mine)
  try {
    return await mine
  } finally {
    if (inside.get(id) === mine) inside.delete(id)
  }
}

const STILL_SAYS_MS = 300_000
const lately = new Map<string, { at: number; met: Met }>()
/** What an app they added says it can do. Asked anew every few minutes, because it can change its mind. When it did, their devices hear of it. */
async function saysIt(id: string): Promise<Met> {
  const had = lately.get(id)
  if (had && Date.now() - had.at < STILL_SAYS_MS) return had.met
  const met = await alone(id, async (row) => {
    const now = await look(doorOf(row)),
      does = keptOf(now)
    if (JSON.stringify(does) !== JSON.stringify(row.does))
      await inTurn(row.owner, (turn) => put(turn, id, { does })).catch(() => {})
    return now
  })
  lately.set(id, { at: Date.now(), met })
  return met
}
const LONGEST_KEPT = 160
const keptOf = ({ can }: Met): Row['does'] =>
  can.map(({ name, says, print, changes, looks }) => ({
    name,
    says: says.replaceAll(/\s+/g, ' ').slice(0, LONGEST_KEPT),
    print,
    ...(changes && { changes }),
    ...(looks && { looks }),
  }))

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
/** For a card, days later: the very app it was made for, if they still have it. */
export async function oneOf(person: string, id: string): Promise<Connected | undefined> {
  return (await connectedOf(person)).find((one) => one.id === id)
}

/** `account`: the one that broke. If they've signed in again meanwhile, it isn't that one any more. */
async function itIsBroken(id: string, account: string | null) {
  const [row] = await db().select({ owner: connected.owner }).from(connected).where(eq(connected.id, id))
  if (row)
    await inTurn(row.owner, async (turn) => {
      const now = await oneNow(turn, id)
      if (now.stands === 'works' && now.account === account) await put(turn, id, { stands: 'broken' })
    }).catch(() => {}) // Signed in meanwhile, or gone.
}

/** For what: "your shopping list". From then on nobody has to ask which of two apps. */
export async function useItFor(person: string, id: string, what: string) {
  const uses = (now: Row) => [...new Set([...now.uses, what])].slice(-MOST_USES)
  await inTurn(person, async (turn) => {
    const all = await turn.tx
      .select()
      .from(connected)
      .where(and(eq(connected.owner, person), eq(connected.gone, false)))
    // It's for one of them now, so no longer for another.
    for (const now of all)
      if (now.id === id) await put(turn, id, { uses: uses(now) })
      else if (now.uses.includes(what)) await put(turn, now.id, { uses: now.uses.filter((one) => one !== what) })
  })
}

/* ---------- what they do with one, on any device ---------- */

const oneNow = async ({ me, tx }: Turn, id: string): Promise<Row> => {
  const [row] = await tx
    .select()
    .from(connected)
    .where(and(eq(connected.id, id), eq(connected.owner, me.id), eq(connected.gone, false)))
  if (!row) throw new Fault('not-yours')
  return row
}
async function put({ me, tx, next }: Turn, id: string, to: To): Promise<Row> {
  const [row] = await tx
    .update(connected)
    .set({ ...to, n: next(), ...(to.stands && { stoodAt: new Date() }) })
    .where(and(eq(connected.id, id), eq(connected.owner, me.id)))
    .returning()
  if (!row) throw new Fault('not-yours')
  return row
}
const lockOf = (secret: string) => createHash('sha256').update(secret).digest('base64url')
const newSecret = () => randomBytes(32).toString('base64url')

/** Only an address people would call one: "mcp.notion.com/mcp" is enough. */
function addressIn(typed: string): string {
  const said = typed.trim(),
    full = /^[a-z][a-z\d+.-]*:\/\//i.test(said) ? said : `https://${said}`
  if (!URL.canParse(full)) throw new Fault('not-an-app')
  const to = new URL(full)
  to.hash = ''
  return to.href
}

export const DISCONNECTED = {
  stands: 'off' as const,
  account: null,
  keys: null,
  link: null,
  does: [],
  trusts: {},
  endsAt: null,
}
export const FORGOTTEN = { ...DISCONNECTED, gone: true, who: null, called: null, may: {}, uses: [], address: null }

async function hasRoom({ me, tx }: Turn, app: string) {
  const mine = await tx
    .select({ app: connected.app, stands: connected.stands })
    .from(connected)
    .where(and(eq(connected.owner, me.id), eq(connected.gone, false)))
  if (
    mine.length >= MOST_APPS ||
    mine.filter((one) => one.app === app && one.stands !== 'coming').length >= MOST_OF_ONE
  )
    throw new Fault('too-many-apps')
}

export const appsOf = (person: string) => ({
  async do(asked: ToApps): Promise<Answered> {
    const now = async (rows: Row[], more: Partial<Answered> = {}): Promise<Answered> => ({
        person,
        apps: rows.map(asApp),
        ...more,
      }),
      change = async (id: string, to: (row: Row) => To) =>
        now([await inTurn(person, async (turn) => put(turn, id, to(await oneNow(turn, id))))])

    if (asked.do === 'connect' || asked.do === 'add') {
      if (await askedTooOften(`apps:${person}`, OFTEN)) throw new Fault('too-fast')
      const [had] = await db().select().from(connected).where(eq(connected.id, asked.id))
      if (had && (had.owner !== person || had.gone)) throw new Fault('not-yours')
      if (asked.do === 'add' || had?.address)
        return add(had, asked.do === 'add' ? asked : { id: asked.id, address: had!.address! }, now)
      const { app, name } = await appOf(had?.app ?? asked.app),
        secret = newSecret(),
        { to, account } = await signInTo({ there: person, app, back: `${BACK()}?with=${secret}` }),
        link = { account, there: person, lock: lockOf(secret), at: Date.now() }
      return now(
        [
          await inTurn(person, async (turn) => {
            if (had) return put(turn, had.id, { link })
            await hasRoom(turn, app)
            return insert(turn, { id: asked.id, app, name, link })
          }),
        ],
        { to },
      )
    }

    if (asked.do === 'came') return now([await came(person, new URLSearchParams(asked.brought))])

    if (asked.do === 'keep')
      return now([
        await inTurn(person, async (turn) => {
          const row = await oneNow(turn, asked.id)
          if (row.stands === 'works') return row
          if (!row.address || !row.does.length || row.link) throw new Fault('link-not-yours')
          return works(turn, row, {})
        }),
      ])

    if (asked.do === 'set')
      return change(asked.id, (row) => ({
        ...(asked.may && { may: { ...row.may, ...asked.may } }),
        ...(asked.called !== undefined && { called: asked.called || null }),
      }))
    if (asked.do === 'inherit') return change(asked.id, () => ({ may: {} }))
    if (asked.do === 'unuse') return change(asked.id, (row) => ({ uses: row.uses.filter((one) => one !== asked.use) }))
    if (asked.do === 'trust')
      return change(asked.id, ({ does, trusts }) => {
        const its = does.filter(({ print }) => asked.prints.includes(print)),
          rest = Object.fromEntries(Object.entries(trusts).filter(([name]) => !its.some((one) => one.name === name)))
        // It has changed since they read it. What they said was about the old one.
        if (its.length !== new Set(asked.prints).size) throw new Fault('card-changed')
        if (asked.on && its.some(({ changes }) => changes)) throw new Fault('not-only-looks')
        return {
          trusts: asked.on ? { ...rest, ...Object.fromEntries(its.map(({ name, print }) => [name, print])) } : rest,
        }
      })
    // The key goes back in both cases. What they allowed there, and what it's for, only stays when they want that.
    return change(asked.id, (row) => {
      lately.delete(row.id)
      return asked.forget || row.stands === 'coming' ? FORGOTTEN : DISCONNECTED
    })

    async function insert(
      { me, tx, next }: Turn,
      row: Pick<typeof connected.$inferInsert, 'id' | 'app' | 'name' | 'link' | 'address' | 'keys' | 'does'>,
    ) {
      const [made] = await tx
        .insert(connected)
        .values({ ...row, owner: me.id, there: person, n: next() })
        .returning()
      return made!
    }
    /** By its address. The first time it only says what it is, and what it can do. */
    async function add(
      had: Row | undefined,
      { id, address: typed, key }: { id: string; address: string; key?: string | undefined },
      answer: typeof now,
    ): Promise<Answered> {
      const address = addressIn(typed),
        app = had?.app ?? `own_${randomBytes(4).toString('hex')}`,
        secret = newSecret()
      let keys: Keys = { ...(key && { key }) }
      const got = await goTo(
        {
          address,
          keys,
          back: BACK(),
          save: async (its) => {
            keys = its
          },
        },
        secret,
      )
      const sealed = Object.keys(keys).length ? seal(JSON.stringify(keys), id) : null,
        met = 'met' in got ? got.met : undefined
      if (met && !met.can.length) throw new Fault('not-an-app')
      const to = {
        address,
        keys: sealed,
        name: met?.name || had?.name || hostOf(address),
        link: 'to' in got ? { lock: lockOf(secret), at: Date.now() } : null,
        ...(met && { does: keptOf(met) }),
      }
      const row = await inTurn(person, async (turn) => {
        if (had) {
          if (had.keys && sealed)
            await turn.tx.insert(givenBack).values({ of: had.id, app: had.app, address: had.address, keys: had.keys })
          return put(turn, had.id, to)
        }
        await hasRoom(turn, app)
        return insert(turn, { id, app, ...to })
      })
      return answer([row], { ...('to' in got && { to: got.to }), ...('wantsKey' in got && { asks: 'key' as const }) })
    }
  },
})

const WAITS_MS = 600,
  LOOKS = 6
/** They're back from an app's own page. It only counts for whoever began it, on this very account of Kakite. */
async function came(person: string, brought: URLSearchParams): Promise<Row> {
  const waiting = (
    await db()
      .select()
      .from(connected)
      .where(and(eq(connected.owner, person), eq(connected.gone, false), isNotNull(connected.link)))
  )
    .filter(({ link }) => Date.now() - link!.at < LINK_LASTS_MS)
    .toSorted((a, b) => b.link!.at - a.link!.at)
  const session = brought.get('session_uri'),
    secret = brought.get('with') ?? brought.get('state')
  if (session) {
    const carried = waiting.filter(({ address }) => !address),
      whose = [...new Set(carried.map(({ link }) => link!.there!))]
    if (!whose.length) throw new Fault('link-not-yours')
    // Asked under the wrong name, it's over for good. So it's only ever asked for the last one they began.
    const account = await isThem(session, whose[0]!),
      row = carried.find(({ link }) => link!.account === account)
    if (!row) throw new Fault('link-not-yours')
    return done(person, row)
  }
  const row = waiting.find(({ link }) => secret && link!.lock === lockOf(secret))
  if (!row) throw new Fault('link-not-yours')
  // Online the service itself says whose browser it was, with a `session_uri`. Without that, somebody could have been sent this link by whoever began it.
  if (!row.address && env.address.startsWith('https:')) {
    await itBroke('composio', 'callback verifier is off').catch(() => {})
    throw new Fault('link-not-yours')
  }
  if (!row.address) return done(person, row)
  // The one-time code is used up by the first try, so nobody comes in between.
  const met = await alone(row.id, (now) => cameBack(doorOf(now), brought)).catch(async (error) => {
    await notYet(person, row)
    throw error
  })
  lately.set(row.id, { at: Date.now(), met })
  return inTurn(person, async (turn) =>
    works(turn, await oneNow(turn, row.id), { does: keptOf(met), ...(met.name && { name: met.name }) }),
  )
}
/** Nothing came of it. Everything is as it was before they pressed Connect. */
const notYet = (person: string, row: Row) => inTurn(person, (turn) => put(turn, row.id, { link: null })).catch(() => {})

async function done(person: string, row: Row): Promise<Row> {
  const { account, there } = row.link as { account: string; there: string },
    one = { there, app: row.app, account }
  let how = await standsHow(one)
  for (let i = 0; how === 'not yet' && i < LOOKS; i += 1) {
    await new Promise((wait) => {
      setTimeout(wait, WAITS_MS)
    })
    how = await standsHow(one)
  }
  if (how !== 'works') {
    await notYet(person, row)
    throw new Fault('app-said-no')
  }
  const who = await whoIn(one).catch(() => undefined)
  return inTurn(person, async (turn) => {
    const now = await oneNow(turn, row.id)
    // On another device it was finished, or begun again, a moment ago.
    if (now.link?.account !== account) return now
    return works(turn, now, {
      account,
      there,
      who: who ?? null,
      endsAt: isGoogles(row.app) ? new Date(Date.now() + GOOGLE_LASTS_MS) : null,
    })
  })
}
/** From here on it can be used, and whatever waited for it goes on by itself. */
async function works(turn: Turn, row: Row, to: To): Promise<Row> {
  const {
      me: { id: person },
      tx,
      write,
    } = turn,
    who = to.who
  // The very same account, connected once more: that's the one they have already, with a fresh key.
  const [same] = who
    ? await tx
        .select()
        .from(connected)
        .where(
          and(
            eq(connected.owner, person),
            eq(connected.app, row.app),
            eq(connected.who, who),
            eq(connected.gone, false),
            ne(connected.id, row.id),
            inArray(connected.stands, ['works', 'broken']),
          ),
        )
    : []
  if (
    !same &&
    row.stands !== 'works' &&
    (await tx.$count(
      connected,
      and(
        eq(connected.owner, person),
        eq(connected.app, row.app),
        eq(connected.gone, false),
        ne(connected.id, row.id),
        inArray(connected.stands, ['works', 'broken']),
      ),
    )) >= MOST_OF_ONE
  )
    throw new Fault('too-many-apps')
  // Somebody else's account in the place of the old one. What it was called, was for and may do was said about that one.
  const isAnother = !same && row.who !== null && row.who !== who
  const its = await put(turn, same?.id ?? row.id, {
    ...(isAnother && { called: null, uses: [], may: {} }),
    ...to,
    link: null,
    stands: 'works',
  })
  // They wanted to fix another one of theirs, and signed in as this one. Then that one is as broken as before.
  if (same)
    await put(
      turn,
      row.id,
      row.stands === 'coming' ? { gone: true, stands: 'off', link: null, account: null } : { link: null },
    )
  const waits = await tx
    .select()
    .from(jobs)
    .where(and(eq(jobs.owner, person), eq(jobs.stands, 'asking'), sql`${jobs.shows} #>> '{needs,app}' = ${row.app}`))
  for (const job of waits) await write(job.id, goOn(job))
  return its
}

/* ---------- what goes by itself. The live program looks ---------- */

const MOST_AT_ONCE = 20
/** Nobody should find out in the middle of asking for something. So it's looked, and then it's said on the page and beside the word "Apps". */
export async function lookForBroken() {
  const broken = await allBroken(),
    rows = broken.length
      ? await db()
          .select({ id: connected.id, account: connected.account })
          .from(connected)
          .where(and(eq(connected.stands, 'works'), inArray(connected.account, broken)))
      : []
  const over = await db()
    .select({ id: connected.id, account: connected.account })
    .from(connected)
    .where(and(eq(connected.stands, 'works'), lt(connected.endsAt, new Date())))
  for (const { id, account } of [...rows, ...over]) await itIsBroken(id, account)
}

/** They went to an app's page and never came back. A new one is gone, and one they had stays as it was. */
export async function forgetHalfway() {
  const old = await db()
    .select({ id: connected.id, owner: connected.owner })
    .from(connected)
    .where(
      and(
        eq(connected.gone, false),
        lt(connected.madeAt, new Date(Date.now() - LINK_LASTS_MS)),
        sql`(${connected.stands} = 'coming' or (${connected.link} ->> 'at')::bigint < ${Date.now() - LINK_LASTS_MS})`,
      ),
    )
    .limit(MOST_AT_ONCE * 10)
  for (const { id, owner } of old)
    await inTurn(owner, async (turn) => {
      const row = await oneNow(turn, id)
      if (row.stands === 'coming') {
        if (!row.link || Date.now() - row.link.at >= LINK_LASTS_MS)
          await put(turn, id, { gone: true, stands: 'off', link: null, keys: null, address: null, does: [] })
      } else await put(turn, id, { link: null })
    }).catch(() => {}) // Signed in meanwhile, or gone.
}

const TRY_AGAIN_MS = 60_000,
  LONGEST_WAIT_MS = DAY_MS,
  TELL_AFTER = 5,
  TRIES_AT_A_STRANGERS = 30
/** Gives keys back that nothing uses any more. It never gives up, because a key that's left behind still opens the door. */
export async function giveKeysBack() {
  const due = await db()
    .select()
    .from(givenBack)
    .where(lte(givenBack.nextAt, new Date()))
    .orderBy(givenBack.nextAt)
    .limit(MOST_AT_ONCE)
  await Promise.all(
    due.map(async ({ id, of, app, account, address, keys, tries }) => {
      try {
        if (account) await giveBack(app, account)
        // An app somebody added can be gone for good. After some weeks only ours is deleted.
        if (address && keys)
          await giveBackThere({ keys: keysOf({ keys, id: of }) }).catch((error) => {
            if (tries < TRIES_AT_A_STRANGERS) throw error
          })
        await db().delete(givenBack).where(eq(givenBack.id, id))
      } catch (error) {
        // Whoever runs Kakite stopped it. That's no failed try, and it goes as soon as it may.
        if (error instanceof Fault && error.code === 'stopped') return
        await db()
          .update(givenBack)
          .set({
            tries: tries + 1,
            nextAt: new Date(Date.now() + Math.min(TRY_AGAIN_MS * 2 ** tries, LONGEST_WAIT_MS)),
          })
          .where(eq(givenBack.id, id))
        if (account && tries + 1 === TELL_AFTER) await itBroke('composio', 'key not given back').catch(() => {})
        console.error('couldn’t give a key back', (error as { cause?: { code?: string } }).cause?.code)
      }
    }),
  )
}
