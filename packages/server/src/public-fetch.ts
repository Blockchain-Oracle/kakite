// Asking an address that a person typed. It has to be a public one: never this computer, our own network, or the place that hands out the server's own keys.
// It's looked at when the line is opened and not before, so a name that points somewhere else a moment later doesn't get through either.
import { MOST_FILE_BYTES } from '@kakite/core/kept/file'
import { lookup, type LookupAddress } from 'node:dns'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { Agent, fetch as askThere, type RequestInit as Asking } from 'undici'

const OURS = new BlockList()
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  OURS.addSubnet(net, bits, 'ipv4')
/** Everything public on the newer internet begins with 2 or 3. What's in it that can lead back to an old address is out as well. */
const PUBLIC_6 = new BlockList(),
  OURS_6 = new BlockList()
PUBLIC_6.addSubnet('2000::', 3, 'ipv6')
for (const [net, bits] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const)
  OURS_6.addSubnet(net, bits, 'ipv6')

export const isPublic = (address: string) => {
  const kind = isIP(address)
  return kind === 4
    ? !OURS.check(address, 'ipv4')
    : kind === 6 && PUBLIC_6.check(address, 'ipv6') && !OURS_6.check(address, 'ipv6')
}

export class NotPublic extends Error {}
const onlyPublic: LookupFunction = (name, how, tell) => {
  lookup(name, { ...how, all: true }, (error, found: LookupAddress[]) => {
    const [first] = found ?? []
    if (error || !first) return tell(error ?? new NotPublic(name), '', 0)
    // One that isn't is enough: which of them is taken isn't up to us.
    if (!found.every(({ address }) => isPublic(address))) return tell(new NotPublic(name), '', 0)
    return how.all ? tell(null, found) : tell(null, first.address, first.family)
  })
}

const OPENS_WITHIN_MS = 8_000,
  MOST_BYTES = 4_000_000,
  MOST_HOPS = 3
/** Packed, a few kilobytes can become gigabytes. So it's asked for as it is, and what comes out is counted once more. */
const AS_IT_IS = 'identity'
export const atMost = (most: number) => {
  let seen = 0
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(piece, out) {
      seen += piece.byteLength
      if (seen > most) out.error(new Error('too much'))
      else out.enqueue(piece)
    },
  })
}
const lineFor = (most: number) => ({
  most,
  agent: new Agent({
    connect: { lookup: onlyPublic, timeout: OPENS_WITHIN_MS },
    connections: 8,
    maxResponseSize: most,
  }),
})
const USUAL = lineFor(MOST_BYTES)
/** For a whole file. */
export const FOR_FILES = lineFor(MOST_FILE_BYTES)

/** Only https, and only by a name: nobody's app has a number for an address. */
export function isAllowed(to: URL) {
  const name = to.hostname.replace(/^\[|\]$/g, '')
  return (
    to.protocol === 'https:' &&
    !to.username &&
    !to.password &&
    (to.port === '' || Number(to.port) > 1023) &&
    !isIP(name) &&
    name.includes('.') &&
    !/\.(?:local|localhost|internal|lan|home|arpa|test)$/i.test(name)
  )
}

const SENDS_ON = [301, 302, 303, 307, 308]
/** Like `fetch`. When it's sent on, the next address has to be a public one too, and a key never goes along to somebody else's. */
export async function publicFetch(
  url: string | URL,
  asking: RequestInit = {},
  { hops = MOST_HOPS, line = USUAL }: { hops?: number; line?: typeof USUAL } = {},
): Promise<Response> {
  const to = new URL(url)
  if (!isAllowed(to)) throw new NotPublic(to.host)
  const how = new Headers(asking.headers)
  how.set('accept-encoding', AS_IT_IS)
  const got = await askThere(to, {
      ...(asking as Asking),
      headers: [...how],
      redirect: 'manual',
      dispatcher: line.agent,
    }),
    next = SENDS_ON.includes(got.status) ? got.headers.get('location') : null
  if (!next)
    return new Response(
      got.body ? (got.body as unknown as ReadableStream<Uint8Array<ArrayBuffer>>).pipeThrough(atMost(line.most)) : null,
      { status: got.status, statusText: got.statusText, headers: [...got.headers] },
    )
  await got.body?.cancel()
  if (hops <= 0) throw new NotPublic('sent on too often')
  const there = new URL(next, to),
    isPost = (asking.method ?? 'GET').toUpperCase() !== 'GET',
    headers = new Headers(asking.headers)
  if (there.origin !== to.origin) for (const name of ['authorization', 'cookie', 'mcp-session-id']) headers.delete(name)
  // What was asked with words in it is only asked again where it's told to keep them.
  if (isPost && (got.status < 307 || there.origin !== to.origin)) throw new NotPublic(there.host)
  return publicFetch(there, { ...asking, headers }, { hops: hops - 1, line })
}
