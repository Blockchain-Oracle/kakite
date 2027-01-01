// The one way to a person's connected apps: which they are, whose account it is there, whether it works, and what may just be done in it.
// We keep this list ourselves. The service that carries them forgets one that broke, and then nobody could say so.
import { MOST_USES, permissions, type Answered, type MayDo, type ToApps } from '@kakite/core/apps/app'
import { Fault } from '@kakite/core/faults'
import { USUAL_WAYS } from '@kakite/core/ways'
import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm'
import { createHash, randomBytes } from 'node:crypto'
import { askedTooOften } from '../asks.ts'
import { itBroke } from '../broke.ts'
import { db } from '../db/index.ts'
import { connected, givenBack, jobs, people } from '../db/schema.ts'
import { env } from '../env.ts'
import { goOn, inTurn, type Turn } from '../kept/jobs.ts'
import { goOnAgain } from '../kept/routines.ts'
import { cameBack, goTo, type Keys } from '../own-app.ts'
import { seal } from '../seal.ts'
import { nowOf } from '../turn.ts'
import { isGoogles, isThem, MOST_OF_ONE, signInTo, standsHow, whoIn } from './composio.ts'
import {
  alone,
  asApp,
  BACK,
  DAY_MS,
  doorOf,
  hostOf,
  keptOf,
  lately,
  LINK_LASTS_MS,
  nameOf,
  oneNow,
  put,
  type Row,
  type To,
} from './row.ts'
import { appOf } from './which-apps.ts'

/** Google ends it by itself after six months, and doesn't say when that is. */
const GOOGLE_LASTS_MS = 180 * DAY_MS
const MOST_APPS = 60,
  OFTEN = { window: 600, max: 60 }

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
/** For a card, days later: the very app it was made for, if they still have it. */
export async function oneOf(person: string, id: string): Promise<Connected | undefined> {
  return (await connectedOf(person)).find((one) => one.id === id)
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
      const { app, name, how } = await appOf(had?.app ?? asked.app)
      // Offered to nobody, so nobody gets sent to a page that only lets companies in.
      if (!had && how === 'not yet') throw new Fault('not-an-app')
      const secret = newSecret(),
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
export async function works(turn: Turn, row: Row, to: To): Promise<Row> {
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
  await goOnAgain(
    turn,
    waits.flatMap(({ from }) => from.routine ?? []),
  )
  return its
}
