// People's connected apps. Everything we ask Composio goes through this one file: find an action, do it, connect, disconnect. Change it for another service, and nothing else changes.
// Keys to people's apps stay there. What comes back is never written down here.
import { Fault } from '@kakite/core/faults'
import { z } from 'zod'
import { env } from './env.ts'

const AT = 'https://backend.composio.dev/api/v3.1'
const ANSWERS_WITHIN_MS = 60_000, SEARCHES_WITHIN_MS = 20_000
/** What it knows about an action or an app hardly ever changes. */
const STILL_TRUE_MS = 3_600_000
/** Who's connected to what changes whenever they press Connect, on any device. */
const STILL_CONNECTED_MS = 20_000
const MOST_GOALS = 7, TRIES = 2, TRY_AGAIN_MS = 400

const said = (code: string, cause?: unknown) => Object.assign(new Error('Composio said no', { cause }), { code })

async function ask<T extends z.ZodType>(shape: T, path: string, { body, method = body === undefined ? 'GET' : 'POST', within = SEARCHES_WITHIN_MS, tries = TRIES }: { body?: unknown; method?: string; within?: number; tries?: number } = {}): Promise<z.infer<T>> {
  const key = env.key('COMPOSIO_API_KEY')
  if (!key) throw new Fault('apps-down', said('no key'))
  const got = await fetch(`${AT}/${path}`, { method, headers: { 'x-api-key': key, 'content-type': 'application/json' }, ...(body !== undefined && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(within) }).catch((cause: unknown) => { throw new Fault('apps-down', said(cause instanceof Error ? cause.name : 'no answer', cause)) })
  if (!got.ok) {
    await got.body?.cancel()
    if (tries > 1 && (got.status === 429 || got.status >= 500)) { await new Promise((done) => { setTimeout(done, TRY_AGAIN_MS) }); return ask(shape, path, { body, method, within, tries: tries - 1 }) }
    throw new Fault('apps-down', said(String(got.status)))
  }
  const found = shape.safeParse(await got.json().catch(() => undefined))
  if (!found.success) throw new Fault('apps-down', said('unexpected answer', found.error))
  return found.data
}

/** Asked once, and again when it's old. A question that failed isn't remembered. */
function remember<T>(lasts: number, work: (key: string) => Promise<T>) {
  const all = new Map<string, { at: number; is: Promise<T> }>()
  const of = (key: string) => {
    const had = all.get(key)
    if (had && Date.now() - had.at < lasts) return had.is
    const is = work(key)
    all.set(key, { at: Date.now(), is })
    is.catch(() => { if (all.get(key)?.is === is) all.delete(key) })
    return is
  }
  return Object.assign(of, { forget: (key: string) => all.delete(key) })
}

/* ---------- what they have ---------- */

export type Connected = { app: string; name: string; logo?: string; account: string; works: boolean }

const Toolkits = z.object({
  items: z.array(z.object({ name: z.string(), slug: z.string(), is_no_auth: z.boolean().optional(), meta: z.object({ logo: z.string().nullish(), description: z.string().nullish() }).nullish(), connected_account: z.object({ id: z.string(), status: z.string() }).nullish() })),
})
const Session = z.object({ session_id: z.string() })

/** A place at Composio for one person. Named by the apps it may look in, so it's a new one when they connect something. */
const sessionFor = remember(STILL_TRUE_MS, async (key) => {
  const [person, apps] = key.split(' ') as [string, string?]
  return (await ask(Session, 'tool_router/session', { body: { user_id: person, manage_connections: { enable: false }, workbench: { enable: false }, ...(apps && { toolkits: { enable: apps.split(',') } }) } })).session_id
})

export const connectedOf = remember(STILL_CONNECTED_MS, async (person): Promise<Connected[]> => {
  const { items } = await ask(Toolkits, `tool_router/session/${await sessionFor(person)}/toolkits?is_connected=true&limit=50`)
  return items.flatMap(({ slug, name, meta, connected_account: account }) => (account ? [{ app: slug, name, account: account.id, works: account.status === 'ACTIVE', ...(meta?.logo && { logo: meta.logo }) }] : []))
})
const theirs = async (person: string) => {
  const apps = (await connectedOf(person)).filter(({ works }) => works).map(({ app }) => app).toSorted()
  return apps.length ? sessionFor(`${person} ${apps.join(',')}`) : undefined
}

/* ---------- what an app can do ---------- */

export type Action = { name: string; app: string; description: string; tags: string[]; print: string; /** Its inputs, as a JSON schema. */ takes: Record<string, unknown> }

const Tool = z.object({ slug: z.string(), description: z.string().nullish(), tags: z.array(z.string()).nullish(), version: z.string().nullish(), toolkit: z.object({ slug: z.string() }).nullish(), input_parameters: z.record(z.string(), z.unknown()).nullish() })
/** One action, by its own name. Nothing when there's none like that. */
export const actionOf = remember(STILL_TRUE_MS, async (name): Promise<Action> => {
  const { slug, description, tags, version, toolkit, input_parameters: takes } = await ask(Tool, `tools/${encodeURIComponent(name)}`)
  return { name: slug, app: toolkit?.slug ?? slug.split('_')[0]!.toLowerCase(), description: description ?? '', tags: tags ?? [], print: `${version ?? ''} ${(description ?? '').length} ${Object.keys(takes ?? {}).length}`, takes: takes ?? { type: 'object', properties: {} } }
})

const Search = z.object({
  tool_schemas: z.record(z.string(), z.unknown()).nullish(),
  toolkit_connection_statuses: z.array(z.object({ toolkit: z.string(), has_active_connection: z.boolean().nullish(), current_user_info: z.record(z.string(), z.unknown()).nullish() })).nullish(),
})
const search = async (session: string, goals: string[]) => ask(Search, `tool_router/session/${session}/search`, { body: { queries: goals.slice(0, MOST_GOALS).map((goal) => ({ use_case: goal })) } })

/** Actions in their own apps that could do this. `accounts` is who they are there, when the app says so. */
export async function find(person: string, goals: string[]): Promise<{ actions: Action[]; accounts: Record<string, string> }> {
  const session = await theirs(person)
  if (!session) return { actions: [], accounts: {} }
  const { tool_schemas: found, toolkit_connection_statuses: apps } = await search(session, goals)
  const actions = await Promise.all(Object.keys(found ?? {}).map((name) => actionOf(name).catch(() => undefined)))
  const accounts = Object.fromEntries((apps ?? []).flatMap(({ toolkit, current_user_info: who }) => { const its = who && whoThere(who); return its ? [[toolkit, its]] : [] }))
  return { actions: actions.filter((one) => one !== undefined), accounts }
}
/** Only what they're called there. The rest of what it says about them stays there. */
const whoThere = (who: Record<string, unknown>) => ['email', 'emailAddress', 'user_email', 'login', 'username', 'user', 'name'].map((key) => who[key]).find((one): one is string => typeof one === 'string' && one.length > 0 && one.length < 100)

/** Apps they haven't connected that could do this. */
export async function appsFor(person: string, goals: string[]): Promise<{ app: string; name: string; logo?: string }[]> {
  const { toolkit_connection_statuses: apps } = await search(await sessionFor(person), goals)
  return Promise.all((apps ?? []).filter(({ has_active_connection: has }) => !has).slice(0, MOST_GOALS).map(({ toolkit }) => appOf(toolkit)))
}
const Toolkit = z.object({ slug: z.string(), name: z.string(), meta: z.object({ logo: z.string().nullish(), description: z.string().nullish() }).nullish() })
export const appOf = remember(STILL_TRUE_MS, async (app) => {
  const { slug, name, meta } = await ask(Toolkit, `toolkits/${encodeURIComponent(app)}`)
  return { app: slug, name, ...(meta?.logo && { logo: meta.logo }), ...(meta?.description && { does: meta.description }) }
})

/* ---------- doing it ---------- */

/** `certain`: the app itself turned it down, so nothing happened. Without that, nobody knows. */
export type Ran = { worked: true; data: unknown } | { worked: false; why: string; certain: boolean }
const Run = z.object({ data: z.unknown(), error: z.string().nullish() })
const TURNED_DOWN = /^4(?!08|29)\d\d$/, INVALID = /invalid request data|missing required|not connected|no connected account/i

/** Asks once and never again: a second try could do it twice. */
export async function run(person: string, name: string, args: Record<string, unknown>): Promise<Ran> {
  const session = await theirs(person)
  if (!session) return { worked: false, why: 'That app isn’t connected.', certain: true }
  const { data, error } = await ask(Run, `tool_router/session/${session}/execute`, { body: { tool_slug: name, arguments: args }, within: ANSWERS_WITHIN_MS, tries: 1 })
  if (!error) return { worked: true, data }
  const status = String((data as { status_code?: unknown } | null)?.status_code ?? '')
  return { worked: false, why: plainly(error), certain: TURNED_DOWN.test(status) || INVALID.test(error) }
}
/** An app may answer with a whole page of its own. */
const LONGEST_WHY = 400
function plainly(error: string) {
  try { const inside = JSON.parse(error) as { error?: unknown; message?: unknown }; for (const one of [inside.message, inside.error]) if (typeof one === 'string') return one.slice(0, LONGEST_WHY) } catch { /* it was plain already */ }
  return error.slice(0, LONGEST_WHY)
}
