// The service that carries people's apps. Everything we ask Composio goes through this one file: look for an app, sign in to it, find an action, do it, give the key back. Change it for another service, and nothing else changes.
// Whose apps are whose is in connected.ts. Keys to people's apps stay there, and what comes back is never written down here.
import { createHash } from 'node:crypto'
import { AppName, FIRST_APPS, type AppPage, type Could, type Offered } from '@kakite/core/apps/app'
import { Fault } from '@kakite/core/faults'
import { z } from 'zod'
import { env } from './env.ts'
import { stoppedNow } from './limits.ts'

const AT = 'https://backend.composio.dev/api/v3.1'
const ANSWERS_WITHIN_MS = 60_000,
  SEARCHES_WITHIN_MS = 20_000
/** What it knows about an action or an app hardly ever changes. */
const STILL_TRUE_MS = 3_600_000
const MOST_GOALS = 7,
  TRIES = 2,
  TRY_AGAIN_MS = 400
/** More different questions than this, and the oldest answer goes. Anybody can look for anything. */
const MOST_REMEMBERED = 2_000

const said = (code: string, cause?: unknown) => Object.assign(new Error('Composio said no', { cause }), { code })
/** It understood, and turned it down. `its`: its own number for why. */
class TurnedDown extends Error {
  readonly code: string
  readonly its: number | undefined
  constructor(status: number, its?: number) {
    super('Composio turned it down')
    this.code = String(status)
    this.its = its
  }
}
const whyNot = (error: unknown) =>
  error instanceof Fault && error.cause instanceof TurnedDown ? error.cause : undefined
const isNotThere = (error: unknown) => whyNot(error)?.code === '404'

/** Whoever runs Kakite pressed Stop. Then nothing goes there at all. */
const isStopped = async () => (await stoppedNow()).has('composio')

const Problem = z.object({ error: z.object({ code: z.number().nullish() }) })
async function ask<T extends z.ZodType>(
  shape: T,
  path: string,
  {
    body,
    method = body === undefined ? 'GET' : 'POST',
    within = SEARCHES_WITHIN_MS,
    tries = TRIES,
  }: { body?: unknown; method?: string; within?: number; tries?: number } = {},
): Promise<z.infer<T>> {
  if (await isStopped()) throw new Fault('stopped')
  const key = env.key('COMPOSIO_API_KEY')
  if (!key) throw new Fault('apps-down', said('no key'))
  const got = await fetch(`${AT}/${path}`, {
    method,
    headers: { 'x-api-key': key, 'content-type': 'application/json' },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(within),
  }).catch((cause: unknown) => {
    throw new Fault('apps-down', said(cause instanceof Error ? cause.name : 'no answer', cause))
  })
  if (!got.ok) {
    // Only its number is kept: its words can have somebody's own in them.
    const its = Problem.safeParse(await got.json().catch(() => undefined)).data?.error.code ?? undefined
    if (tries > 1 && (got.status === 429 || got.status >= 500)) {
      await new Promise((done) => {
        setTimeout(done, TRY_AGAIN_MS)
      })
      return ask(shape, path, { body, method, within, tries: tries - 1 })
    }
    throw new Fault(
      'apps-down',
      got.status < 500 && got.status !== 429 ? new TurnedDown(got.status, its) : said(String(got.status)),
    )
  }
  const found = shape.safeParse(await got.json().catch(() => undefined))
  if (!found.success) throw new Fault('apps-down', said('unexpected answer', found.error))
  return found.data
}

/** Asked once, and again when it's old. A question that failed isn't remembered. */
export function remember<T>(lasts: number, work: (key: string) => Promise<T>) {
  const all = new Map<string, { at: number; is: Promise<T> }>()
  const of = (key: string) => {
    const had = all.get(key)
    if (had && Date.now() - had.at < lasts) return had.is
    const is = work(key)
    all.delete(key)
    all.set(key, { at: Date.now(), is })
    if (all.size > MOST_REMEMBERED) all.delete(all.keys().next().value!)
    is.catch(() => {
      if (all.get(key)?.is === is) all.delete(key)
    })
    return is
  }
  return Object.assign(of, { forget: (key: string) => all.delete(key) })
}

/* ---------- which apps there are ---------- */

const Toolkit = z.object({
  slug: z.string(),
  name: z.string(),
  app: z.string().nullish(),
  no_auth: z.boolean().nullish(),
  auth_guide_url: z.string().nullish(),
  deprecated: z.unknown().optional(),
  auth_schemes: z.array(z.string()).nullish(),
  composio_managed_auth_schemes: z.array(z.string()).nullish(),
  auth_config_details: z.array(z.object({ mode: z.string() })).nullish(),
  meta: z.object({ description: z.string().nullish() }).nullish(),
})
type Its = z.infer<typeof Toolkit>
/** They register Kakite by themselves the first time, so nobody has to have done that before. */
const BY_ITSELF = ['DCR_OAUTH', 'CIMD_OAUTH'],
  BY_KEY = ['API_KEY', 'BEARER_TOKEN', 'BASIC', 'BASIC_WITH_JWT']
function howIn({
  auth_schemes: ways,
  auth_config_details: more,
  composio_managed_auth_schemes: ready,
}: Its): Offered['how'] {
  const all = ways ?? more?.map(({ mode }) => mode) ?? []
  return ready?.length || all.some((way) => BY_ITSELF.includes(way))
    ? 'page'
    : all.some((way) => BY_KEY.includes(way))
      ? 'key'
      : 'not yet'
}
/** "Notion MCP" is Notion to everybody else. */
const plainApp = (name: string) => name.replace(/\s+mcp$/i, '').trim()
const asOffered = (its: Its): Offered => {
  const how = howIn(its),
    does = its.meta?.description,
    help = its.auth_guide_url
  return {
    app: its.slug,
    name: plainApp(its.name),
    how,
    ...(does && { does }),
    ...(how === 'key' && help?.startsWith('https://') && { help }),
  }
}

/** One app, by what it's called there. */
export const appOf = remember(STILL_TRUE_MS, async (app): Promise<Offered> =>
  asOffered(
    await ask(Toolkit, `toolkits/${encodeURIComponent(app)}`).catch((error) => {
      throw isNotThere(error) ? new Fault('not-an-app', error) : error
    }),
  ),
)

const EASIEST: Offered['how'][] = ['page', 'key', 'not yet']
const PAGE_SIZE = 48,
  MOST_FOUND = 12,
  LONGEST_SEARCH = 60,
  LONGEST_CURSOR = 512
const directory = z.object({ items: z.array(Toolkit), next_cursor: z.string().nullish() })
/** Keep the most direct connection when the service has several versions of an app. */
const fromDirectory = remember(STILL_TRUE_MS, async (query): Promise<AppPage> => {
  const { items, next_cursor: next } = await ask(directory, 'toolkits?' + query)
  const name = new URLSearchParams(query).get('search') ?? ''
  const all = items
    .filter(({ slug, no_auth: open, deprecated }) => !open && deprecated !== true && AppName.safeParse(slug).success)
    .map((its) => ({ of: (its.app ?? its.name).toLowerCase(), ...asOffered(its) }))
  const best = Map.groupBy(all, ({ of }) => of)
    .values()
    .map(
      (some) =>
        some.toSorted((a, b) => EASIEST.indexOf(a.how) - EASIEST.indexOf(b.how) || a.app.length - b.app.length)[0]!,
    )
  const near = ({ name: its }: Offered) => {
    const at = its.toLowerCase()
    return at === name ? 0 : at.startsWith(name) ? 1 : at.includes(name) ? 2 : 3
  }
  const apps = [...best].map(({ of: _, ...one }) => one)
  if (name) apps.sort((a, b) => near(a) - near(b))
  return { apps, ...(next && { next }) }
})

export function browseApps(name: string, cursor = '') {
  const search = name.trim().toLowerCase().replaceAll(/\s+/g, ' ').slice(0, LONGEST_SEARCH)
  const query = new URLSearchParams({ limit: String(PAGE_SIZE), type: 'native' })
  if (search) query.set('search', search)
  else query.set('sort_by', 'alphabetically')
  if (cursor) query.set('cursor', z.string().max(LONGEST_CURSOR).parse(cursor))
  return fromDirectory(query.toString())
}

export const offered = async (name = ''): Promise<Offered[]> =>
  name.trim() ? (await browseApps(name)).apps.slice(0, MOST_FOUND) : FIRST_APPS

const LOGOS = 'https://logos.composio.dev/api/',
  BIGGEST_LOGO = 300_000
/** Its real logo. The page never asks them for it itself, so nobody there hears who looks at what. */
export const logoOf = remember(24 * STILL_TRUE_MS, async (app) => {
  const got = await fetch(`${LOGOS}${encodeURIComponent(app)}`, {
      signal: AbortSignal.timeout(SEARCHES_WITHIN_MS),
      redirect: 'error',
    }).catch((cause) => {
      throw new Fault('not-yours', cause)
    }),
    kind = got.headers.get('content-type') ?? ''
  if (!got.ok || !kind.startsWith('image/')) throw new Fault('not-yours')
  const picture = await got.arrayBuffer()
  if (picture.byteLength > BIGGEST_LOGO) throw new Fault('not-yours')
  return { picture, kind }
})

const Named = z.object({ name: z.string(), tags: z.array(z.string()).nullish(), is_deprecated: z.boolean().nullish() })
/** "Create Project (API v1)" is "Create project". */
const plainDoes = (name: string) => {
  const words = name.replaceAll(/\s*\([^)]*\)/g, '').trim()
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase()
}
const about = ({ name }: { name: string }) =>
  plainDoes(name)
    .toLowerCase()
    .split(' ')
    .slice(1)
    .map((word) => word.replace(/s$/, ''))
const MOST_NAMED = 14
/** What it can do there, from that app's own list, what people want most first. */
export const could = remember(STILL_TRUE_MS, async (app): Promise<Could> => {
  const List = z.object({ items: z.array(Named), total_items: z.number().nullish() }),
    at = `tools?toolkit_slug=${encodeURIComponent(app)}`
  const [main, all] = await Promise.all([ask(List, `${at}&important=true&limit=100`), ask(List, `${at}&limit=100`)])
  const good = ({ items }: typeof all) =>
      items.filter(({ name, is_deprecated: old }) => !old && !/deprecated/i.test(name)),
    marked = (one: z.infer<typeof Named>, hint: string) => one.tags?.includes(hint) ?? false,
    looksOnly = (one: z.infer<typeof Named>) => marked(one, 'readOnlyHint')
  // What an app is about is the word that comes up most in its own list: "task" in Todoist, "document" in Google Docs.
  const often = new Map<string, number>()
  for (const one of good(all))
    for (const word of new Set(about(one))) if (word.length > 3) often.set(word, (often.get(word) ?? 0) + 1)
  const weighs = (one: z.infer<typeof Named>) => Math.max(0, ...about(one).map((word) => often.get(word) ?? 0)),
    kind = (one: z.infer<typeof Named>) => (marked(one, 'createHint') ? 0 : marked(one, 'destructiveHint') ? 2 : 1)
  // Of those about the same thing, the shortest names are the plainest: "Send message", and not "Batch modify messages by filter".
  const plainest = (which: (one: z.infer<typeof Named>) => boolean) => {
    const first = good(main).filter(which)
    return [
      ...new Set(
        (first.length ? first : good(all).filter(which))
          .toSorted((a, b) => kind(a) - kind(b) || weighs(b) - weighs(a) || a.name.length - b.name.length)
          .map(({ name }) => plainDoes(name)),
      ),
    ].slice(0, MOST_NAMED)
  }
  return {
    looks: plainest(looksOnly),
    changes: plainest((one) => !looksOnly(one)),
    many: all.total_items ?? good(all).length,
  }
})

/* ---------- signing in to one, and giving the key back ---------- */

/** One connection, by its own number, and who it belongs to there. */
export type Account = { there: string; app: string; account: string }
/** A place at Composio that can only reach exactly these. "app:number,app:number" after whose they are. */
const placeFor = remember(STILL_TRUE_MS, async (key) => {
  const [there, all] = key.split(' ') as [string, string?],
    its = all?.split(',').map((one) => one.split(':') as [string, string]) ?? []
  const pinned = Object.fromEntries(
    [...Map.groupBy(its, ([app]) => app)].map(([app, some]) => [app, some.map(([, account]) => account)]),
  )
  return (
    await ask(z.object({ session_id: z.string() }), 'tool_router/session', {
      body: {
        user_id: there,
        manage_connections: { enable: false },
        workbench: { enable: false },
        instant: false,
        ...(its.length && {
          toolkits: { enable: Object.keys(pinned) },
          connected_accounts: pinned,
          multi_account: { enable: true, max_accounts_per_toolkit: MOST_OF_ONE },
        }),
      },
    })
  ).session_id
})
/** Two accounts of one app are common, more than five are nobody's. */
export const MOST_OF_ONE = 5
const placeOf = (all: Account[]) =>
  placeFor(
    `${all[0]!.there} ${all
      .map(({ app, account }) => `${app}:${account}`)
      .toSorted()
      .join(',')}`,
  )

/** It has no way in for us, or needs none. */
const NO_WAY_IN = [4308, 4326]
/** A page to sign in on, made for this one time. `back` is where it brings them. */
export async function signInTo({
  there,
  app,
  back,
}: {
  there: string
  app: string
  back: string
}): Promise<{ to: string; account: string }> {
  const { redirect_url: to, connected_account_id: account } = await ask(
    z.object({ redirect_url: z.url(), connected_account_id: z.string() }),
    `tool_router/session/${await placeFor(there)}/link`,
    { body: { toolkit: app, callback_url: back }, tries: 1 },
  ).catch((error) => {
    const why = whyNot(error)
    throw why?.its && NO_WAY_IN.includes(why.its)
      ? new Fault('app-shut', error)
      : why?.code === '404'
        ? new Fault('not-an-app', error)
        : error
  })
  return { to, account }
}
/** They're back, and Composio wants to hear from us who they are before anything counts. It gives the connection's number. */
export const isThem = async (session: string, there: string) =>
  (
    await ask(z.object({ connected_account_id: z.string() }), 'connected_accounts/complete_auth', {
      body: { session_uri: session, user_id: there },
      tries: 1,
    }).catch((error) => {
      throw whyNot(error) ? new Fault('link-not-yours', error) : error
    })
  ).connected_account_id

const ONE = z.object({
    id: z.string(),
    status: z.string(),
    user_id: z.string(),
    toolkit: z.object({ slug: z.string() }),
  }),
  WORKS = 'ACTIVE',
  NOT_YET = ['INITIATED', 'INITIALIZING']
/** How one connection stands. It has to be this very person's, in this very app. */
export async function standsHow({ there, app, account }: Account): Promise<'works' | 'not yet' | 'broken'> {
  const its = await ask(ONE, `connected_accounts/${encodeURIComponent(account)}`).catch((error) => {
    if (isNotThere(error)) return undefined
    throw error
  })
  return !its || its.user_id !== there || its.toolkit.slug !== app
    ? 'broken'
    : its.status === WORKS
      ? 'works'
      : NOT_YET.includes(its.status)
        ? 'not yet'
        : 'broken'
}

const BROKEN = ['EXPIRED', 'FAILED', 'REVOKED', 'INACTIVE'],
  MOST_PAGES = 20
/** Every connection that stopped working, of everybody at once. */
export async function allBroken(): Promise<string[]> {
  const Page = z.object({ items: z.array(z.object({ id: z.string() })), next_cursor: z.string().nullish() }),
    found: string[] = []
  let cursor: string | null | undefined
  for (let page = 0; page < MOST_PAGES; page += 1) {
    const { items, next_cursor: next } = await ask(
      Page,
      `connected_accounts?limit=100&${BROKEN.map((one) => `statuses=${one}`).join('&')}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
    )
    found.push(...items.map(({ id }) => id))
    if (!next) break
    cursor = next
  }
  return found
}

/** Google ends every key of theirs that we have when one of them is taken back: with Gmail goes Calendar. */
export const isGoogles = (app: string) => app.startsWith('google') || app === 'gmail' || app === 'youtube'
/** The key is deleted, and where that takes nothing else with it, the app is told as well. Gone already is just as good. */
export const giveBack = async (app: string, account: string) => {
  await ask(
    z.unknown(),
    `connected_accounts/${encodeURIComponent(account)}${isGoogles(app) ? '' : '?revoke_on_delete=true'}`,
    { method: 'DELETE' },
  ).catch((error) => {
    if (!isNotThere(error)) throw error
  })
}

/* ---------- what an app can do ---------- */

export type Action = {
  name: string
  app: string
  description: string
  tags: string[]
  print: string
  /** Its inputs, as a JSON schema. */ takes: Record<string, unknown>
}

const Tool = z.object({
  slug: z.string(),
  description: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  version: z.string().nullish(),
  toolkit: z.object({ slug: z.string() }).nullish(),
  input_parameters: z.record(z.string(), z.unknown()).nullish(),
})
/** One action, by its own name. Nothing when there's none like that. */
export const actionOf = remember(STILL_TRUE_MS, async (name): Promise<Action> => {
  const {
    slug,
    description,
    tags,
    version,
    toolkit,
    input_parameters: takes,
  } = await ask(Tool, `tools/${encodeURIComponent(name)}`)
  return {
    name: slug,
    app: toolkit?.slug ?? slug.split('_')[0]!.toLowerCase(),
    description: description ?? '',
    tags: tags ?? [],
    print: `${version ?? ''} ${(description ?? '').length} ${Object.keys(takes ?? {}).length}`,
    takes: takes ?? { type: 'object', properties: {} },
  }
})

const Who = z.record(z.string(), z.unknown())
const Search = z.object({
  tool_schemas: z.record(z.string(), z.unknown()).nullish(),
  toolkit_connection_statuses: z
    .array(
      z.object({
        toolkit: z.string(),
        has_active_connection: z.boolean().nullish(),
        current_user_info: Who.nullish(),
        accounts: z.array(z.object({ user_info: Who.nullish() })).nullish(),
      }),
    )
    .nullish(),
})
const search = async (place: string, goals: string[]) =>
  ask(Search, `tool_router/session/${place}/search`, {
    body: { queries: goals.slice(0, MOST_GOALS).map((goal) => ({ use_case: goal })) },
  })

/** Actions in exactly these that could do it. All of them have to belong to one person there. */
export async function find(all: Account[], goals: string[]): Promise<Action[]> {
  const pins = [...Map.groupBy(all, ({ app }) => app).values()].flatMap((same) => same.slice(0, MOST_OF_ONE)),
    { tool_schemas: found } = await search(await placeOf(pins), goals)
  return (await Promise.all(Object.keys(found ?? {}).map((name) => actionOf(name).catch(() => undefined)))).filter(
    (one) => one !== undefined,
  )
}

const AN_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  HAS_ADDRESS = ['email', 'emailAddress', 'user_email', 'owner_email', 'mail', 'userPrincipalName', 'summary'],
  HAS_NAME = ['login', 'username', 'user_name', 'user', 'display_name', 'name'],
  HAS_TEAM = ['team', 'workspace_name', 'workspace'],
  LONGEST_WHO = 254
/** Who they are there: their address, or their name and the team it's in. The rest of what it says about them stays there. */
export function whoThere(who: Record<string, unknown>): string | undefined {
  const text = (names: string[], fits = (_: string) => true) =>
    names
      .map((name) => who[name])
      .find(
        (one): one is string => typeof one === 'string' && one.trim() !== '' && one.length <= LONGEST_WHO && fits(one),
      )
  const team = text(HAS_TEAM),
    its = text(HAS_ADDRESS, (one) => AN_ADDRESS.test(one)) ?? text(HAS_NAME)
  return its && team && !its.includes(team) ? `${its} in ${team}`.slice(0, LONGEST_WHO) : (its ?? team)
}
/** Some apps don't say. Then nothing is shown, and nothing is made up. */
export async function whoIn(one: Account): Promise<string | undefined> {
  const { toolkit_connection_statuses: apps } = await search(await placeOf([one]), ['see whose account this is']),
    its = apps?.find(({ toolkit }) => toolkit === one.app),
    who = its?.current_user_info ?? its?.accounts?.[0]?.user_info
  return who ? whoThere(who) : undefined
}

/** Apps that could do this, whether they have them or not. */
export async function appsFor(there: string, goals: string[]): Promise<Offered[]> {
  const { toolkit_connection_statuses: apps } = await search(await placeFor(there), goals)
  return (
    await Promise.all((apps ?? []).slice(0, MOST_GOALS).map(({ toolkit }) => appOf(toolkit).catch(() => undefined)))
  ).filter((one) => one !== undefined && one.how !== 'not yet') as Offered[]
}

/* ---------- a file that goes along ---------- */

type Shape = { anyOf?: Shape[]; items?: Shape; properties?: object }
const isAFile = (its?: Shape) => its?.properties !== undefined && 's3key' in its.properties
/** Which of its inputs are files, and whether it takes several there. The service says it the same way for every app. */
export const filesIn = ({ takes }: Pick<Action, 'takes'>): Record<string, 'one' | 'several'> =>
  Object.fromEntries(
    Object.entries((takes.properties ?? {}) as Record<string, Shape>).flatMap(
      ([name, its]): [string, 'one' | 'several'][] => {
        const ways = [its, ...(its.anyOf ?? [])]
        return ways.some(({ items }) => isAFile(items))
          ? [[name, 'several']]
          : ways.some(isAFile)
            ? [[name, 'one']]
            : []
      },
    ),
  )

export type ToCarry = { name: string; type: string; bytes: Buffer }
/** `key`: where it lies. `new_presigned_url`: where it's put, once. */
const Place = z.object({
  key: z.string(),
  new_presigned_url: z.url(),
  metadata: z.object({ storage_backend: z.string() }).nullish(),
})
const aPlaceFor = ({ name, type, bytes }: ToCarry, { app, name: action }: Pick<Action, 'app' | 'name'>) =>
  ask(Place, 'files/upload/request', {
    body: {
      toolkit_slug: app,
      tool_slug: action,
      filename: name,
      mimetype: type,
      md5: createHash('md5').update(bytes).digest('hex'),
    },
  })
/** Our key may not be allowed to. Then nobody is offered it, instead of hearing so after their yes. */
export const carriesFiles = remember(STILL_TRUE_MS, async () =>
  aPlaceFor(
    { name: 'nothing.txt', type: 'text/plain', bytes: Buffer.of() },
    { app: 'gmail', name: 'GMAIL_SEND_EMAIL' },
  ).then(
    () => true,
    (error) => {
      if (whyNot(error)) return false
      throw error
    },
  ),
)
/** Puts it at the service, and gives what an action takes for it. Only once somebody has said yes, or for an app of their own. */
export async function carry(file: ToCarry, action: Pick<Action, 'app' | 'name'>) {
  const { key, new_presigned_url: to, metadata } = await aPlaceFor(file, action)
  const got = await fetch(to, {
    method: 'PUT',
    headers: {
      'content-type': file.type,
      ...(metadata?.storage_backend.startsWith('azure') && { 'x-ms-blob-type': 'BlockBlob' }),
    },
    body: new Uint8Array(file.bytes),
    signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
  }).catch((cause: unknown) => {
    throw new Fault('apps-down', said('no place for a file', cause))
  })
  if (!got.ok) throw new Fault('apps-down', said(`a file ${got.status}`))
  return { name: file.name, mimetype: file.type, s3key: key }
}

/* ---------- doing it ---------- */

/** `certain`: the app itself turned it down, so nothing happened. Without that, nobody knows. `broken`: they aren't signed in there any more, so it wasn't even begun. */
export type Ran = { worked: true; data: unknown } | { worked: false; why: string; certain: boolean; broken?: boolean }
const Run = z.object({ data: z.unknown(), error: z.string().nullish() })
const TURNED_DOWN = /^4(?!08|29)\d\d$/,
  INVALID = /invalid request data|missing required/i
/** Its number for "this connection isn't active", and what apps themselves answer to a key that isn't good any more. */
const NOT_ACTIVE = 4302,
  SIGNED_OUT = '401'

/** Asks once and never again: a second try could do it twice. */
export async function run(one: Account, name: string, args: Record<string, unknown>): Promise<Ran> {
  if (await isStopped())
    return {
      worked: false,
      why: 'I can’t use your apps right now, so nothing went out. Try it again later.',
      certain: true,
    }
  const place = await placeOf([one])
  const got = await ask(Run, `tool_router/session/${place}/execute`, {
    body: { tool_slug: name, arguments: args },
    within: ANSWERS_WITHIN_MS,
    tries: 1,
  }).catch((error): Ran => {
    const why = whyNot(error)
    if (why?.its === NOT_ACTIVE)
      return { worked: false, why: 'They were signed out there.', certain: true, broken: true }
    if (why) return { worked: false, why: 'It didn’t take that.', certain: true }
    throw error
  })
  if ('worked' in got) return got
  if (!got.error) return { worked: true, data: got.data }
  const status = String((got.data as { status_code?: unknown } | null)?.status_code ?? '')
  return {
    worked: false,
    why: plainly(got.error),
    certain: TURNED_DOWN.test(status) || INVALID.test(got.error),
    ...(status === SIGNED_OUT && { broken: true }),
  }
}
/** An app may answer with a whole page of its own. */
const LONGEST_WHY = 400
export function plainly(error: string) {
  try {
    const inside = JSON.parse(error) as { error?: unknown; message?: unknown }
    for (const one of [inside.message, inside.error]) if (typeof one === 'string') return one.slice(0, LONGEST_WHY)
  } catch {
    /* it was plain already */
  }
  return error.slice(0, LONGEST_WHY)
}
