import { fileNameOf, PARTS_OF_A_FILE, typeOf } from '@kakite/core/files'
import { filesOf } from '@kakite/server/files'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const Part = z.enum(PARTS_OF_A_FILE)
/** A name in any language, the way a header takes it. */
const inHeader = (name: string) => `attachment; filename="${name.replaceAll(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replaceAll(/['()*]/g, (one) => `%${one.charCodeAt(0).toString(16).toUpperCase()}`)}`

/** Always something to save, and never a page: whatever is in it doesn't run on our address. */
export const GET = forSomebody(async ({ request, who, at }) => {
  const part = Part.parse(new URL(request.url).searchParams.get('part') ?? 'whole'), { file, bytes } = await filesOf(who.id).part(z.uuid().parse(at.id), part)
  const kind = part === 'picture' ? 'jpg' : part === 'print' ? 'pdf' : file.kind
  return new Response(new Uint8Array(bytes), { headers: { 'content-type': typeOf(kind), 'content-length': String(bytes.length), 'content-disposition': inHeader(fileNameOf({ name: file.name, kind })), 'cache-control': part === 'picture' ? 'private, max-age=3600' : 'no-store', 'content-security-policy': "sandbox; default-src 'none'", 'x-content-type-options': 'nosniff' } })
})
