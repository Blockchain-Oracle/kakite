// Which apps there are, who can connect them, and what each can do there. All of it from the service that carries them, and nobody's own.
import { AppName, FIRST_APPS, type AppPage, type Could, type Offered } from '@kakite/core/apps/app'
import { Fault } from '@kakite/core/faults'
import { z } from 'zod'
import {
  ask,
  isNotThere,
  MOST_GOALS,
  placeFor,
  remember,
  search,
  SEARCHES_WITHIN_MS,
  STILL_TRUE_MS,
} from './composio.ts'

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
/** There's a way to sign in, but only for a company, for a page or as a bot, and never as yourself. Or you can, and then nothing can be done there (Discord). Read in the service's own pages on 31 December 2026. When one opens up, its name goes from here, and everything else follows. */
const NOT_FOR_A_PERSON = ['whatsapp', 'instagram', 'facebook', 'telegram', 'line', 'discord']
function howIn({
  slug,
  auth_schemes: ways,
  auth_config_details: more,
  composio_managed_auth_schemes: ready,
}: Its): Offered['how'] {
  if (NOT_FOR_A_PERSON.includes(slug)) return 'not yet'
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
  return { apps: listOf(items, new URLSearchParams(query).get('search') ?? ''), ...(next && { next }) }
})
/** Letters of a name before somebody surely means this app. */
const MEANS_IT = 3
/** What they can connect, the nearest to what they typed first. One that can't be connected is only there when they type its own name. */
export function listOf(items: Its[], name: string): Offered[] {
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
  return apps.filter((one) => one.how !== 'not yet' || (name.length >= MEANS_IT && near(one) < 2))
}

export function browseApps(name: string, cursor = '') {
  const typed = name.trim().toLowerCase().replaceAll(/\s+/g, ' ').slice(0, LONGEST_SEARCH)
  const query = new URLSearchParams({ limit: String(PAGE_SIZE), type: 'native' })
  if (typed) query.set('search', typed)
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

/** Apps that could do this, whether they have them or not. */
export async function appsFor(there: string, goals: string[]): Promise<Offered[]> {
  const { toolkit_connection_statuses: apps } = await search(await placeFor(there), goals)
  return (
    await Promise.all((apps ?? []).slice(0, MOST_GOALS).map(({ toolkit }) => appOf(toolkit).catch(() => undefined)))
  ).filter((one) => one !== undefined && one.how !== 'not yet') as Offered[]
}
