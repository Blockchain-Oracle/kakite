// The brain and the apps, played by a check. Everything between them is the real thing: what may be done, what waits for a yes, and what Stop and Undo leave behind.
process.env.COMPOSIO_API_KEY = process.env.OPENAI_API_KEY = 'only-for-a-check'

type Said = Record<string, unknown>
type Its = { is: string; people?: string[]; place?: string[]; changes?: string[]; to?: string[]; about?: string[]; words?: string[]; nobody_else?: boolean; does: (args: Said) => unknown | Promise<unknown> }

const app = (name: string) => name.split('_')[0]!.toLowerCase()
export const call = (name: string, args: Said, id = `call_${name}`): Said => ({ type: 'function_call', call_id: id, name, arguments: JSON.stringify({ kakite_says: name, ...args }) })
export const says = (text: string): Said => ({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] })

/** `thinks`: what the brain answers, one after the other. `heard`: everything it was given each time. */
export function pretend(actions: Record<string, Its>) {
  const thinks: ((body: { input: Said[]; tools: Said[] }) => Said[] | Promise<Said[]>)[] = [], heard: { input: Said[]; tools: Said[] }[] = [], did: { name: string; args: Said }[] = []
  const apps = [...new Set(Object.keys(actions).map(app))]
  const answers = async (url: string, body: Said): Promise<unknown> => {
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
    if (url.endsWith('/session')) return { session_id: 'pretend' }
    if (url.includes('/toolkits')) return { items: apps.map((slug) => ({ slug, name: slug, connected_account: { id: `ca_${slug}`, status: 'ACTIVE' } })) }
    const [, name] = /\/tools\/(\w+)$/.exec(url) ?? []
    if (name) return { slug: name, description: name, tags: actions[name]!.is === 'reads' ? ['readOnlyHint'] : [], toolkit: { slug: app(name) }, input_parameters: { type: 'object', properties: Object.fromEntries(['id', 'project_id', 'content', 'to', 'body', 'format', 'guests', 'url', 'tell'].map((key) => [key, {}])) } }
    if (url.endsWith('/execute')) { const { tool_slug: its, arguments: args } = body as { tool_slug: string; arguments: Said }; did.push({ name: its, args }); return { data: await actions[its]!.does(args), error: null } }
    throw new Error(`nobody plays ${url}`)
  }
  globalThis.fetch = async (url, how) => Response.json(await answers(String(url), how?.body ? JSON.parse(String(how.body)) as Said : {}))
  return { thinks, heard, did }
}
