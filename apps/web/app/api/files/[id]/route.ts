import { Fault } from '@kakite/core/faults'
import { fileNameOf, MOST_FILE_BYTES, PARTS_OF_A_FILE, typeOf } from '@kakite/core/kept/file'
import { filesOf } from '@kakite/server/files'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const Part = z.enum(PARTS_OF_A_FILE)
/** A name in any language, the way a header takes it. */
const inHeader = (name: string) =>
  `attachment; filename="${name.replaceAll(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replaceAll(/['()*]/g, (one) => `%${one.charCodeAt(0).toString(16).toUpperCase()}`)}`

/** Always something to save, and never a page: whatever is in it doesn't run on our address. */
export const GET = forSomebody(async ({ request, who, at }) => {
  const part = Part.parse(new URL(request.url).searchParams.get('part') ?? 'whole'),
    { file, bytes } = await filesOf(who.id).part(z.uuid().parse(at.id), part)
  const kind = part === 'picture' ? 'jpg' : part === 'print' ? 'pdf' : file.kind
  return new Response(new Uint8Array(bytes), {
    headers: {
      'content-type': typeOf(kind),
      'content-length': String(bytes.length),
      'content-disposition': inHeader(fileNameOf({ name: file.name, kind })),
      'cache-control': part === 'picture' ? 'private, max-age=3600' : 'no-store',
      'content-security-policy': "sandbox; default-src 'none'",
      'x-content-type-options': 'nosniff',
    },
  })
})

/** Its picture, and the few words around both. */
const AND_MORE = 4_000_000
const Pages = z.coerce.number().int().min(1).max(100_000).optional().catch(undefined)
/** They changed it in its own app, and it comes back as a new version of this one. Or only how it looks comes, and how many pages it has (`?part=picture`). */
export const PUT = forSomebody(async ({ request, who, at }) => {
  // Looked at before it's read, so nobody can fill the server with one big file. One that doesn't say how big it is isn't read at all.
  const long = Number(request.headers.get('content-length') ?? Infinity)
  if (!(long <= MOST_FILE_BYTES + AND_MORE)) throw new Fault('file-too-big')
  const given = await request.formData(),
    [whole, picture] = await Promise.all(
      ['whole', 'picture'].map(async (name) => {
        const it = given.get(name)
        return it instanceof Blob ? Buffer.from(await it.arrayBuffer()) : undefined
      }),
    )
  const { searchParams: asked } = new URL(request.url)
  if (asked.get('part') === 'picture')
    return {
      person: who.id,
      files: await filesOf(who.id).drawn(z.uuid().parse(at.id), { picture, pages: Pages.parse(given.get('pages')) }),
    }
  if (!whole) throw new Fault('not-understood')
  return {
    person: who.id,
    files: await filesOf(who.id).changed(z.uuid().parse(at.id), z.uuid().parse(asked.get('as')), whole, picture),
  }
})
