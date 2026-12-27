// Our own few calls to Composio, which holds the permissions and talks to the apps. Its library brings
// forty more with it, for ten addresses. Nothing here knows any app by name.
import * as z from 'zod'
import type { Entry } from './catalogue'
import { type Weight, weightOf } from './labels.ts'

/** Why something there didn't work, in the only ways that change what we say. */
export type AppTrouble =
  /** The permission is gone: taken back, or run out. */
  | 'ended'
  /** They're connected, and this wasn't part of what they allowed. */
  | 'notAllowed'
  | 'busy'
  | 'failed'
  /** It was sent off and no answer came. It may have happened. */
  | 'unsure'

export class AppError extends Error {
  readonly why: AppTrouble
  constructor(why: AppTrouble, options?: ErrorOptions) {
    super(why, options)
    this.why = why
  }
}

const HOME = 'https://backend.composio.dev/api/v3.1'
const TIMEOUT_MS = 25_000
const APPS_A_PAGE = 1_000
/** Their list is three pages long. This only stops a list that never ends. */
const MOST_PAGES = 10
/** Nothing that deletes, no way to connect or disconnect from inside, and no computer of theirs to run code on. */
const LIMITS = { tags: { disable: ['destructiveHint'] }, manage_connections: { enable: false }, workbench: { enable: false } }

const refusal = z.object({ error: z.object({ slug: z.string().nullish() }) })
const ran = z.object({ data: z.unknown(), error: z.string().nullish(), result_type: z.string().nullish() })
const wentWrong = z.object({ status_code: z.number().nullish() })
/** Some apps say "ok: false" in an answer that went well. */
const saysNo = z.object({ ok: z.literal(false), error: z.string().nullish() })
const account = z.object({ status: z.string(), user_id: z.string() })
const session = z.object({ session_id: z.string() })
const page = z.object({ items: z.array(z.looseObject({ slug: z.string(), name: z.string(), meta: z.looseObject({}) })), next_cursor: z.string().nullish() })
const tool = z.object({ slug: z.string(), name: z.string(), description: z.string().nullish(), human_description: z.string().nullish(), tags: z.array(z.string()).nullish(), input_parameters: z.record(z.string(), z.unknown()).nullish(), toolkit: z.object({ slug: z.string() }) })
const found = z.object({ results: z.array(z.object({ primary_tool_slugs: z.array(z.string()).nullish(), related_tool_slugs: z.array(z.string()).nullish() })) })

const GONE = /invalid_auth|token_revoked|token_expired|account_inactive|not_authed|invalid_grant/
const NO_LONGER = new Set(['ToolRouterV2_NoActiveConnection', 'ConnectedAccount_ResourceNotFound'])

/** Something that can be done in an app: what it's for, what it takes, and whether it only looks. */
export type Action = { slug: string; app: string; name: string; about: string; takes: Record<string, unknown>; weight: Weight }
const asAction = ({ slug, name, description, human_description: plain, tags, input_parameters: takes, toolkit }: z.infer<typeof tool>): Action => ({
  slug,
  app: toolkit.slug,
  name,
  about: plain || description || name,
  takes: takes ?? {},
  weight: weightOf(slug, toolkit.slug, tags ?? []),
})

/** Only the parts we read. An answer in another shape is no answer. */
async function read<Shape extends z.ZodType>(shape: Shape, answer: Promise<unknown>, lost: AppTrouble = 'failed') {
  const known = shape.safeParse(await answer)
  if (!known.success) throw new AppError(lost, { cause: known.error })
  return known.data
}
const at = (id: string) => `connected_accounts/${encodeURIComponent(id)}`

export function openComposio(key: string, { home = HOME, ask = fetch }: { home?: string; ask?: typeof fetch } = {}) {
  /** When something changes there, no answer doesn't mean that nothing happened. */
  const call = async (method: string, path: string, body?: object, isChange = false) => {
    const lost: AppTrouble = isChange ? 'unsure' : 'failed'
    const response = await ask(`${home}/${path}`, {
      method,
      headers: { 'x-api-key': key, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    }).catch((cause: unknown) => {
      throw new AppError(lost, { cause })
    })
    const answer: unknown = await response.json().catch(() => undefined)
    if (response.ok && answer !== undefined) return answer
    if (response.ok) throw new AppError(lost)
    const slug = refusal.safeParse(answer).data?.error.slug ?? ''
    // Only the name of what went wrong. Their messages can quote what was sent.
    console.error('composio:', method, path.split(/[/?]/)[0], response.status, slug)
    if (NO_LONGER.has(slug)) throw new AppError('ended')
    if (response.status === 429) throw new AppError('busy')
    throw new AppError(response.status >= 500 ? lost : 'failed')
  }
  const open = async (user: string, apps: readonly string[]) => (await read(session, call('POST', 'tool_router/session', { user_id: user, toolkits: { enable: apps }, ...LIMITS }))).session_id

  return {
    /** Every app there is, the most used first. */
    apps: async (): Promise<Entry[]> => {
      const all: Entry[] = []
      let cursor = ''
      for (let i = 0; i < MOST_PAGES; i++) {
        const { items, next_cursor: next } = await read(page, call('GET', `toolkits?${new URLSearchParams({ limit: String(APPS_A_PAGE), sort_by: 'usage', ...(cursor ? { cursor } : {}) })}`))
        all.push(...(items as Entry[]))
        if (!next) return all
        cursor = next
      }
      return all
    },
    /** Where one person's one app runs. It can do nothing in any other app, and delete nothing in this one. */
    open: (user: string, app: string) => open(user, [app]),
    /** Where actions are looked for. Nobody's account is in it, so nothing can run there. */
    openToSearch: (user: string, apps: readonly string[]) => open(user, apps),
    /** The actions that fit what's wanted, by name, the best first. */
    search: async (id: string, wanted: readonly string[]) => {
      const { results } = await read(found, call('POST', `tool_router/session/${id}/search`, { queries: wanted.map((what) => ({ use_case: what })) }))
      return results.map(({ primary_tool_slugs: first, related_tool_slugs: more }) => [...new Set([...(first ?? []), ...(more ?? [])])])
    },
    action: async (slug: string) => asAction(await read(tool, call('GET', `tools/${encodeURIComponent(slug)}`))),
    /** What an app can do, the parts that matter most first. For when a search comes back empty. */
    actionsOf: async (app: string, limit = 20) => (await read(z.object({ items: z.array(tool) }), call('GET', `tools?${new URLSearchParams({ toolkit_slug: app, important: 'true', limit: String(limit) })}`))).items.map(asAction),
    /** Where they sign in, and the name the permission will have. */
    link: async (id: string, app: string, back: string) => {
      const { redirect_url: address, connected_account_id: accountId } = await read(z.object({ redirect_url: z.url({ protocol: /^https$/ }), connected_account_id: z.string() }), call('POST', `tool_router/session/${id}/link`, { toolkit: app, callback_url: back }))
      return { address, account: accountId }
    },
    /** Whether the permission is there, and is the one we asked for. */
    isActive: async (id: string, user: string) => {
      const { status, user_id: whose } = await read(account, call('GET', at(id)))
      return status === 'ACTIVE' && whose === user
    },
    /** Ends it at the app first, then forgets it there. False when it's still standing. */
    end: async (id: string) => {
      // One that was never finished has nothing to take back.
      await call('POST', `${at(id)}/revoke`, {}).catch(() => {})
      return call('DELETE', at(id)).then(
        () => true,
        (error: unknown) => error instanceof AppError && error.why === 'ended',
      )
    },
    /** Does it. What comes back was written by other people, and is as large as they like. */
    run: async (id: string, { slug, weight }: Pick<Action, 'slug' | 'weight'>, values: object): Promise<unknown> => {
      if (weight === 'never') throw new AppError('notAllowed')
      const isChange = weight === 'change'
      const { data, error, result_type: how } = await read(ran, call('POST', `tool_router/session/${id}/execute`, { tool_slug: slug, arguments: values }, isChange), isChange ? 'unsure' : 'failed')
      const no = saysNo.safeParse(data).data
      if (!error && !no && (how ?? 'completed') === 'completed') return data
      const status = wentWrong.safeParse(data).data?.status_code ?? 0
      console.error('composio action:', slug, how ?? '', status)
      if (status === 401 || GONE.test(`${no?.error} ${error}`)) throw new AppError('ended')
      if (status === 403 || no?.error === 'missing_scope' || how === 'blocked') throw new AppError('notAllowed')
      if (status === 429 || no?.error === 'ratelimited') throw new AppError('busy')
      // Only a clear no means that nothing happened.
      const isNo = Boolean(no) || (status >= 400 && status < 500)
      throw new AppError(isChange && !isNo ? 'unsure' : 'failed')
    },
  }
}
export type Composio = ReturnType<typeof openComposio>
