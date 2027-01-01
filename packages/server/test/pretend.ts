// The brain and the apps, played by a check. Everything between them is the real thing: what may be done, what waits for a yes, and what Stop and Undo leave behind.
import { eq, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { connected, people } from '../src/db/schema.ts'

process.env.COMPOSIO_API_KEY = process.env.OPENAI_API_KEY = 'only-for-a-check'

type Said = Record<string, unknown>
type Its = {
  is: string
  people?: string[]
  place?: string[]
  changes?: string[]
  to?: string[]
  about?: string[]
  words?: string[]
  nobody_else?: boolean
  /** Its inputs that aren't just words. */ takes?: Said
  does: (args: Said) => unknown | Promise<unknown>
}

const app = (name: string) => name.split('_')[0]!.toLowerCase()
export const call = (name: string, args: Said, id = `call_${name}`): Said => ({
  type: 'function_call',
  call_id: id,
  name,
  arguments: JSON.stringify({ kakite_says: name, ...args }),
})
export const says = (text: string): Said => ({
  type: 'message',
  role: 'assistant',
  content: [{ type: 'output_text', text }],
})

let apps: string[] = []
/** They have every one of the apps that are played. */
export async function haveThem(owner: string, more: Partial<typeof connected.$inferInsert> = {}) {
  for (const name of apps) {
    const [who] = await db()
      .update(people)
      .set({ n: sql`${people.n} + 1` })
      .where(eq(people.id, owner))
      .returning({ n: people.n })
    await db()
      .insert(connected)
      .values({
        id: newId(),
        owner,
        n: who!.n,
        app: name,
        name,
        there: owner,
        account: `ca_${name}_${owner}`,
        stands: 'works',
        ...more,
      })
  }
}

/** `thinks`: what the brain answers, one after the other. `heard`: everything it was given each time. */
export function pretend(actions: Record<string, Its>) {
  const thinks: ((body: { input: Said[]; tools: Said[] }) => Said[] | Promise<Said[]>)[] = [],
    heard: { input: Said[]; tools: Said[] }[] = [],
    did: { name: string; args: Said }[] = []
  /** The connections at the service: how each stands, whose it is and who they are there. */
  const there = new Map<string, { status: string; user_id: string; app: string; who?: string }>(),
    givenBack: string[] = []
  /** What's made in each box at OpenAI, by its name there: one after the other, whoever asks. `carried`: the files that were put at the service. */
  const makes: ((body: Said) => Record<string, Buffer | string> | Promise<Record<string, Buffer | string>>)[] = [],
    boxes = new Map<string, Map<string, Buffer>>(),
    carried: { name: string; bytes: string }[] = [],
    may = { carry: true }
  apps = [...new Set(Object.keys(actions).map(app))]
  const inBox = async (url: string, method: string, form: unknown): Promise<Response> => {
    const [, box, id, isIts] = /\/containers(?:\/([\w-]+))?(?:\/files(?:\/([^/?]+))?(\/content)?)?/.exec(url) ?? []
    if (!box) {
      const its = newId()
      boxes.set(its, new Map())
      return Response.json({ id: its })
    }
    const its = boxes.get(box)!
    if (method === 'DELETE') {
      boxes.delete(box)
      return Response.json({})
    }
    if (isIts) return new Response(new Uint8Array(its.get(decodeURIComponent(id!))!))
    if (form instanceof FormData) {
      const file = form.get('file') as File
      its.set(`given ${file.name}`, Buffer.from(await file.arrayBuffer()))
      return Response.json({ path: `/mnt/data/${file.name}` })
    }
    return Response.json({
      data: [...its].map(([name, bytes], i) => ({
        id: name,
        path: `/mnt/data/${name}`,
        bytes: bytes.length,
        source: name.startsWith('given ') ? 'user' : 'assistant',
        created_at: i,
      })),
    })
  }
  const answers = async (url: string, body: Said, method: string): Promise<unknown> => {
    if (url.includes('api.openai.com')) {
      const usage = { input_tokens: 10, output_tokens: 10 }
      if ((body.text as { format?: { name: string } } | undefined)?.format?.name === 'sorted') {
        const [name] = (body.input as { content: string }[])[1]!.content.split('\n'),
          { does: _, takes: _takes, ...its } = actions[name!]!
        return {
          status: 'completed',
          usage,
          output: [
            says(
              JSON.stringify({
                nobody_else: false,
                people: [],
                place: [],
                changes: [],
                to: [],
                about: [],
                words: [],
                ...its,
              }),
            ),
          ],
        }
      }
      if ((body.text as { format?: { name: string } } | undefined)?.format?.name === 'made') {
        const box = (body.tools as { container: string }[])[0]!.container,
          next = makes.shift(),
          { open = '[]', ...made } = next ? await next(body) : {}
        for (const [name, bytes] of Object.entries(made)) boxes.get(box)?.set(name, Buffer.from(bytes))
        return {
          status: 'completed',
          usage,
          output: [says(JSON.stringify({ left_open: JSON.parse(String(open)) as string[] }))],
        }
      }
      heard.push(body as never)
      const next = thinks.shift()
      return { status: 'completed', usage, output: next ? await next(body as never) : [says('Done.')] }
    }
    if (url.endsWith('/session'))
      return { session_id: `${String(body.user_id)} ${JSON.stringify(body.connected_accounts ?? {})}` }
    if (url.endsWith('/link')) {
      const account = `ca_${there.size}`
      there.set(account, {
        status: 'INITIATED',
        user_id: decodeURI(url).split('/session/')[1]!.split(' ')[0]!,
        app: String(body.toolkit),
      })
      return {
        redirect_url: `https://sign.in/?back=${encodeURIComponent(String(body.callback_url))}`,
        connected_account_id: account,
      }
    }
    if (url.endsWith('/search'))
      return {
        tool_schemas: {},
        toolkit_connection_statuses: [...there]
          .filter(([account]) => url.includes(account))
          .map(([, its]) => ({ toolkit: its.app, current_user_info: { email: its.who } })),
      }
    const [, account] = /\/connected_accounts\/(\w+)/.exec(url) ?? []
    if (account && method === 'DELETE') {
      givenBack.push(account)
      return {}
    }
    if (account) {
      const its = there.get(account)!
      return { id: account, ...its, toolkit: { slug: its.app } }
    }
    const [, kit] = /\/toolkits\/(\w+)$/.exec(url) ?? []
    if (kit) return { slug: kit, name: kit, composio_managed_auth_schemes: ['OAUTH2'] }
    const [, name] = /\/tools\/(\w+)$/.exec(url) ?? []
    if (name)
      return {
        slug: name,
        description: name,
        tags: actions[name]!.is === 'reads' ? ['readOnlyHint'] : [],
        toolkit: { slug: app(name) },
        input_parameters: {
          type: 'object',
          properties: {
            ...actions[name]!.takes,
            ...Object.fromEntries(
              ['id', 'project_id', 'content', 'to', 'body', 'format', 'guests', 'url', 'tell'].map((key) => [key, {}]),
            ),
          },
        },
      }
    if (url.endsWith('/execute')) {
      const { tool_slug: its, arguments: args } = body as { tool_slug: string; arguments: Said }
      did.push({ name: its, args })
      const data = await actions[its]!.does(args),
        { error = null } = (data ?? {}) as { error?: string }
      return { data, error }
    }
    throw new Error(`nobody plays ${url}`)
  }
  globalThis.fetch = async (url, how) => {
    const to = String(url),
      method = how?.method ?? 'GET'
    if (to.includes('/v1/containers')) return inBox(to, method, how?.body)
    if (to.endsWith('/files/upload/request')) {
      if (!may.carry) return Response.json({ error: { code: 812 } }, { status: 403 })
      const { filename: name } = JSON.parse(String(how?.body)) as { filename: string }
      return Response.json({ key: `lies/${name}`, new_presigned_url: `https://put.here/${encodeURIComponent(name)}` })
    }
    if (to.startsWith('https://put.here/')) {
      carried.push({ name: decodeURIComponent(to.slice(17)), bytes: Buffer.from(how?.body as Uint8Array).toString() })
      return new Response()
    }
    return Response.json(await answers(to, how?.body ? (JSON.parse(String(how.body)) as Said) : {}, method))
  }
  return { thinks, heard, did, there, givenBack, makes, boxes, carried, may }
}
