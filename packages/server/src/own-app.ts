// An app somebody added themselves, by its address. It has to have a way in for assistants (MCP), and it's a stranger: whatever it says about itself can only make us more careful.
// Its key is only ever locked in our database (seal.ts), and every address it names has to be a public one (public-fetch.ts).
import { createHash } from 'node:crypto'
import {
  Client,
  StreamableHTTPClientTransport,
  type jsonSchemaValidator,
  type JsonSchemaValidator,
  UnauthorizedError,
  type OAuthClientProvider,
  type OAuthDiscoveryState,
  type StoredOAuthClientInformation,
  type StoredOAuthTokens,
} from '@modelcontextprotocol/client'
import { Fault } from '@kakite/core/faults'
import type { Action, Ran } from './apps/composio.ts'
import { plainly } from './apps/composio.ts'
import { NotPublic, publicFetch } from './public-fetch.ts'

const OPENS_WITHIN_MS = 20_000,
  ANSWERS_WITHIN_MS = 60_000
/** It can say it does thousands of things. These many are looked at. */
export const MOST_DOES = 200
const LONGEST_NAME = 100,
  LONGEST_SAYS = 1_000

/** Everything we have to remember to get in again. `asked` is only there while they're on its page. */
export type Keys = {
  key?: string
  client?: StoredOAuthClientInformation
  tokens?: StoredOAuthTokens
  found?: OAuthDiscoveryState
  asked?: string
}
type Door = {
  address: string
  keys: Keys
  /** Where its page brings them back to. */ back: string
  /** Written down at once: some apps give a key only one time. */ save: (keys: Keys) => Promise<void>
}

/** Keeps what the sign-in needs. The library does the rest: finding its page, telling it who Kakite is, and getting a new key when the old one ran out. */
class SignsIn implements OAuthClientProvider {
  to: string | undefined
  private readonly door: Door
  private readonly secret: string | undefined
  constructor(door: Door, secret?: string) {
    this.door = door
    this.secret = secret
  }
  get redirectUrl() {
    return this.door.back
  }
  get clientMetadata() {
    return {
      client_name: 'Kakite',
      redirect_uris: [this.door.back],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }
  }
  private async put(some: Partial<Keys>) {
    Object.assign(this.door.keys, some)
    await this.door.save(this.door.keys)
  }
  clientInformation() {
    return this.door.keys.client
  }
  saveClientInformation(client: StoredOAuthClientInformation) {
    return this.put({ client })
  }
  tokens() {
    return this.door.keys.tokens
  }
  saveTokens(tokens: StoredOAuthTokens) {
    return this.put({ tokens })
  }
  /** It comes back with them, and only who has it can finish. */
  state() {
    return this.secret ?? ''
  }
  saveDiscoveryState(found: OAuthDiscoveryState) {
    return this.put({ found })
  }
  discoveryState() {
    return this.door.keys.found
  }
  redirectToAuthorization(to: URL) {
    this.to = to.href
  }
  /** Only when somebody is really on their way there. Otherwise it's a key that ran out, and nothing is begun. */
  async saveCodeVerifier(asked: string) {
    if (this.secret) await this.put({ asked })
  }
  codeVerifier() {
    const { asked } = this.door.keys
    if (!asked) throw new Fault('link-not-yours')
    return asked
  }
  async invalidateCredentials(which: 'all' | 'client' | 'tokens' | 'verifier' | 'discovery') {
    const { keys } = this.door
    if (which === 'all' || which === 'tokens') delete keys.tokens
    if (which === 'all' || which === 'client') delete keys.client
    if (which === 'all' || which === 'discovery') delete keys.found
    await this.door.save(keys)
  }
}

const way = (door: Door, signsIn: SignsIn) => {
  const { key } = door.keys
  return new StreamableHTTPClientTransport(new URL(door.address), {
    fetch: publicFetch as typeof fetch,
    authProvider: key ? { token: async () => key } : signsIn,
  })
}

/** The library checks what an app answers against patterns that the same app wrote, and a slow one would hold everybody up. What it answers is only ever read as data, so there's nothing to check. */
const BELIEVES: jsonSchemaValidator = {
  getValidator:
    <T>(): JsonSchemaValidator<T> =>
    (input) => ({ valid: true, data: input as T, errorMessage: undefined }),
}
async function inside<T>(door: Door, signsIn: SignsIn, work: (app: Client) => Promise<T>): Promise<T> {
  const app = new Client(
      { name: 'Kakite', version: '1' },
      { inputRequired: { autoFulfill: false }, jsonSchemaValidator: BELIEVES },
    ),
    tooLong = setTimeout(() => void app.close().catch(() => {}), OPENS_WITHIN_MS + ANSWERS_WITHIN_MS)
  try {
    await app.connect(way(door, signsIn), { timeout: OPENS_WITHIN_MS })
    return await work(app)
  } finally {
    clearTimeout(tooLong)
    await app.close().catch(() => {})
  }
}

/** What it calls itself, and all it says it can do. */
export type Met = { name: string; can: Its[] }
export type Its = {
  name: string
  says: string
  print: string
  changes?: true
  /** By its own words. */ looks?: true
  takes: Record<string, unknown>
}
const printOf = (all: unknown) => createHash('sha256').update(JSON.stringify(all)).digest('base64url').slice(0, 22)
async function meet(app: Client): Promise<Met> {
  const { tools } = await app.listTools(undefined, { timeout: ANSWERS_WITHIN_MS }),
    { name = '', title } = app.getServerVersion() ?? {}
  return {
    name: (title ?? name).trim().slice(0, LONGEST_NAME),
    can: tools
      .filter((one) => one.name.length <= LONGEST_NAME)
      .slice(0, MOST_DOES)
      .map(({ name: its, description = '', inputSchema, annotations }) => ({
        name: its,
        says: (description.trim() || annotations?.title || '').trim().slice(0, LONGEST_SAYS),
        print: printOf([its, description, inputSchema, annotations]),
        ...(annotations?.readOnlyHint === false || annotations?.destructiveHint === true
          ? { changes: true as const }
          : annotations?.readOnlyHint === true && { looks: true as const }),
        takes: inputSchema as Record<string, unknown>,
      })),
  }
}

const SHUT = [401, 403]
const statusOf = (error: unknown): number | undefined => {
  const { status, code, cause } = (error ?? {}) as { status?: unknown; code?: unknown; cause?: unknown }
  return typeof status === 'number'
    ? status
    : typeof code === 'number' && code >= 400 && code < 600
      ? code
      : cause
        ? statusOf(cause)
        : undefined
}

/** Goes there for the first time. `to`: its own page to sign in on. `wantsKey`: it has none that would take us, so it needs a key. */
export async function goTo(door: Door, secret: string): Promise<{ met: Met } | { to: string } | { wantsKey: true }> {
  const signsIn = new SignsIn(door, secret)
  try {
    return { met: await inside(door, signsIn, meet) }
  } catch (error) {
    // It goes straight to their browser, so it's a page and nothing that could run.
    if (signsIn.to && new URL(signsIn.to).protocol !== 'https:') throw new Fault('not-an-app', error)
    if (signsIn.to) return { to: signsIn.to }
    if (door.keys.key && (error instanceof UnauthorizedError || SHUT.includes(statusOf(error) ?? 0)))
      throw new Fault('app-key-wrong', error)
    // It said "sign in", and then had no page for somebody it doesn't know.
    if (
      error instanceof UnauthorizedError ||
      SHUT.includes(statusOf(error) ?? 0) ||
      door.keys.found?.resourceMetadata ||
      door.keys.found?.authorizationServerMetadata
    )
      return { wantsKey: true }
    throw new Fault('not-an-app', error)
  }
}
/** They're back from its page, with what it gave them. */
export async function cameBack(door: Door, brought: URLSearchParams): Promise<Met> {
  if (brought.get('error') || !brought.get('code')) throw new Fault('app-said-no')
  const signsIn = new SignsIn(door)
  await way(door, signsIn)
    .finishAuth(brought)
    .catch((error) => {
      throw error instanceof Fault ? error : new Fault('app-said-no', error)
    })
  delete door.keys.asked
  await door.save(door.keys)
  return look(door)
}
/** What it says it can do right now. */
export const look = (door: Door): Promise<Met> =>
  inside(door, new SignsIn(door), meet).catch((error) => {
    throw isSignedOut(error)
      ? new SignedOut()
      : new Fault('apps-down', Object.assign(new Error('an app they added'), { code: 'own' }))
  })

/** They aren't signed in there any more. */
export class SignedOut extends Error {}
const isSignedOut = (error: unknown) => error instanceof UnauthorizedError || statusOf(error) === 401

type Said = {
  type: string
  text?: string
  data?: string
  mimeType?: string
  resource?: { uri?: string; mimeType?: string; text?: string; blob?: string }
}
/** What it answers, as data when it is some, and as its words when not. A picture or a file comes the same way as from any other app. */
function dataIn({ structuredContent, content = [] }: { structuredContent?: unknown; content?: Said[] }): unknown {
  const files = content.flatMap(({ data, mimeType, resource }) => {
    const bytes = data ?? resource?.blob,
      type = resource?.mimeType ?? mimeType ?? ''
    return bytes
      ? [{ name: resource?.uri?.split('/').at(-1) ?? '', mimetype: type, s3url: `data:${type};base64,${bytes}` }]
      : []
  })
  const texts = content
    .flatMap(({ text, resource }) => text ?? resource?.text ?? [])
    .map((text) => {
      try {
        return JSON.parse(text) as unknown
      } catch {
        return text
      }
    })
  const says = structuredContent ?? (texts.length === 1 ? texts[0] : texts)
  return files.length ? { says, files } : says
}
/** Asked once. When it breaks on the way, nobody knows if it happened. */
export async function runThere(door: Door, name: string, args: Record<string, unknown>): Promise<Ran> {
  let isAsked = false
  try {
    const got = await inside(door, new SignsIn(door), (app) => {
        isAsked = true
        return app.callTool({ name, arguments: args }, { timeout: ANSWERS_WITHIN_MS })
      }),
      data = dataIn(got as Parameters<typeof dataIn>[0])
    return got.isError
      ? { worked: false, why: plainly(typeof data === 'string' ? data : JSON.stringify(data)), certain: false }
      : { worked: true, data }
  } catch (error) {
    if (isSignedOut(error)) return { worked: false, why: 'They were signed out there.', certain: true, broken: true }
    if (error instanceof NotPublic)
      return { worked: false, why: 'It sent me to an address I don’t go to.', certain: !isAsked }
    return { worked: false, why: 'It didn’t answer.', certain: !isAsked, later: true }
  }
}
/** Tells it that the key isn't used any more, when it has a place for that. Most don't, and then only ours is deleted. */
export async function giveBackThere({ keys: { tokens, client, found } }: { keys: Keys }) {
  const { revocation_endpoint: at } = (found?.authorizationServerMetadata ?? {}) as { revocation_endpoint?: unknown },
    token = tokens?.refresh_token ?? tokens?.access_token
  if (typeof at !== 'string' || !token || !client) return
  await publicFetch(at, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      token,
      client_id: client.client_id,
      ...(client.client_secret && { client_secret: client.client_secret }),
    }).toString(),
    signal: AbortSignal.timeout(OPENS_WITHIN_MS),
  }).then(async (got) => {
    await got.body?.cancel()
    if (got.status >= 500) throw new Error('couldn’t take it')
  })
}

/* ---------- the way our own code calls its actions ---------- */

const LONGEST_ACTION = 64
/** The clever part only takes some letters. Two names that would come out the same are kept apart by what they stand for. */
export const actionName = (app: string, name: string) => {
  const plain = name.replaceAll(/[^\w-]/g, '_'),
    room = LONGEST_ACTION - app.length - 1
  return `${app}_${plain === name && plain.length <= room ? plain : `${plain.slice(0, room - 7)}_${printOf(name).replaceAll('-', '_').slice(0, 6)}`}`
}
/** None of its own labels are taken along: with none, it's never sorted as only looking. */
export const asAction = (app: string, { name, says, print, takes }: Its): Action => ({
  name: actionName(app, name),
  app,
  description: says || name,
  tags: [],
  print,
  takes,
})
