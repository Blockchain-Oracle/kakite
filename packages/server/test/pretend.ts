// The brain and the apps, played by a check. Everything between them is the real thing: what may be done, what waits for a yes, and what Stop and Undo leave behind.
import { eq, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { connected, people } from '../src/db/schema.ts'

process.env.COMPOSIO_API_KEY = process.env.OPENAI_API_KEY = 'only-for-a-check'

type Said = Record<string, unknown>
type Its = { is: string; people?: string[]; place?: string[]; changes?: string[]; to?: string[]; about?: string[]; words?: string[]; nobody_else?: boolean; does: (args: Said) => unknown | Promise<unknown> }

const app = (name: string) => name.split('_')[0]!.toLowerCase()
export const call = (name: string, args: Said, id = `call_${name}`): Said => ({ type: 'function_call', call_id: id, name, arguments: JSON.stringify({ kakite_says: name, ...args }) })
export const says = (text: string): Said => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] })

let apps: string[] = []
/** They have every one of the apps that are played. */
export async function haveThem(owner: string, more: Partial<typeof connected.$inferInsert> = {}) {
  for (const name of apps) {
    const [who] = await db().update(people).set({ n: sql`${people.n} + 1` }).where(eq(people.id, owner)).returning({ n: people.n })
    await db().insert(connected).values({ id: newId(), owner, n: who!.n, app: name, name, there: owner, account: `ca_${name}_${owner}`, stands: 'works', ...more })
  }
}

/** `thinks`: what the brain answers, one after the other. `heard`: everything it was given each time. */
export function pretend(actions: Record<string, Its>) {
  const thinks: ((body: { input: Said[]; tools: Said[] }) => Said[] | Promise<Said[]>)[] = [], heard: { input: Said[]; tools: Said[] }[] = [], did: { name: string; args: Said }[] = []
  /** The connections at the service: how each stands, whose it is and who they are there. */
  const there = new Map<string, { status: string; user_id: string; app: string; who?: string }>(), givenBack: string[] = []
  apps = [...new Set(Object.keys(actions).map(app))]
  const answers = async (url: string, body: Said, method: string): Promise<unknown> => {
    if (url.includes('api.openai.com')) {
      const usage = { input_tokens: 10, output_tokens: 10 }
      if ((body.text as { format?: { name: string } } | undefined)?.format?.name === 'sorted') {
        const [name] = (body.input as { content: string }[])[1]!.content.split('\n'), { does: _, ...its } = actions[name!]!
        return { status: 'completed', usage, output: [says(JSON.stringify({ nobody_else: false, people: [], place: [], changes: [], to: [], about: [], words: [], ...its }))] }
      }
      heard.push(body as never)
      const next = thinks.shift()
      return { status: 'completed', usage, output: next ? await next(body as never) : [says('Done.')] }
    }
    if (url.endsWith('/session')) return { session_id: `${String(body.user_id)} ${JSON.stringify(body.connected_accounts ?? {})}` }
    if (url.endsWith('/link')) { const account = `ca_${there.size}`; there.set(account, { status: 'INITIATED', user_id: decodeURI(url).split('/session/')[1]!.split(' ')[0]!, app: String(body.toolkit) }); return { redirect_url: `https://sign.in/?back=${encodeURIComponent(String(body.callback_url))}`, connected_account_id: account } }
    if (url.endsWith('/search')) return { tool_schemas: {}, toolkit_connection_statuses: [...there].filter(([account]) => url.includes(account)).map(([, its]) => ({ toolkit: its.app, current_user_info: { email: its.who } })) }
    const [, account] = /\/connected_accounts\/(\w+)/.exec(url) ?? []
    if (account && method === 'DELETE') { givenBack.push(account); return {} }
    if (account) { const its = there.get(account)!; return { id: account, ...its, toolkit: { slug: its.app } } }
    const [, kit] = /\/toolkits\/(\w+)$/.exec(url) ?? []
    if (kit) return { slug: kit, name: kit, composio_managed_auth_schemes: ['OAUTH2'] }
    const [, name] = /\/tools\/(\w+)$/.exec(url) ?? []
    if (name) return { slug: name, description: name, tags: actions[name]!.is === 'reads' ? ['readOnlyHint'] : [], toolkit: { slug: app(name) }, input_parameters: { type: 'object', properties: Object.fromEntries(['id', 'project_id', 'content', 'to', 'body', 'format', 'guests', 'url', 'tell'].map((key) => [key, {}])) } }
    if (url.endsWith('/execute')) { const { tool_slug: its, arguments: args } = body as { tool_slug: string; arguments: Said }; did.push({ name: its, args }); return { data: await actions[its]!.does(args), error: null } }
    throw new Error(`nobody plays ${url}`)
  }
  globalThis.fetch = async (url, how) => Response.json(await answers(String(url), how?.body ? JSON.parse(String(how.body)) as Said : {}, how?.method ?? 'GET'))
  return { thinks, heard, did, there, givenBack }
}
