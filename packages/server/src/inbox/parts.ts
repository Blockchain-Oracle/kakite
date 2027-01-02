// What an email is built of, and which of its parts a person attached to it.
import type { Paper, PaperKind } from '@kakite/core/inbox/papers'
import { isAnyPicture } from '@kakite/core/kept/file'
import { z } from 'zod'
import { named } from '../taken-out.ts'

/** Of an email, as Gmail builds it. */
export type Part = {
  partId?: string | undefined
  mimeType?: string | undefined
  filename?: string | undefined
  headers?: { name: string; value: string }[] | undefined
  body?: { data?: string | undefined; attachmentId?: string | undefined; size?: number | undefined } | undefined
  parts?: Part[] | undefined
}
export const Part: z.ZodType<Part> = z.object({
  partId: z.string().optional(),
  mimeType: z.string().optional(),
  filename: z.string().optional(),
  headers: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
  body: z
    .object({ data: z.string().optional(), attachmentId: z.string().optional(), size: z.number().optional() })
    .optional(),
  get parts() {
    return z.array(Part).optional()
  },
})
/** These go along by themselves and say nothing to a person: a signature nobody reads, an invitation that lies in the calendar, what a mail program couldn't show. */
const FOR_MACHINES =
    /^(?:text\/calendar|text\/x-amp-html|application\/(?:ics|pgp-signature|pgp-keys|pgp-encrypted|(?:x-)?pkcs7-(?:signature|mime)|ms-tnef)|message\/(?:delivery-status|disposition-notification))$/,
  NAMED_FOR_MACHINES = /^(?:winmail\.dat|smime\.p7[a-z]|(?:signature|encrypted)\.asc|att\d{3,}\.\w+|.+\.(?:ics|p7s))$/i,
  /** A logo is smaller, and a photo somebody pulled into what they wrote is bigger. */ A_PHOTO_BYTES = 100_000
type Lies = Paper & {
  /** It stands in the middle of what they wrote, and every newsletter does that with its pictures. */ isInside: boolean
}
function liesIn(part: Part, message: string, isRelated = false): Lies[] {
  const {
      partId,
      mimeType = '',
      filename = '',
      body: { attachmentId: id, size = 0 } = {},
      headers = [],
      parts = [],
    } = part,
    isInside = isRelated || mimeType === 'multipart/related'
  if (!id || !partId) return parts.flatMap((one) => liesIn(one, message, isInside))
  if (FOR_MACHINES.test(mimeType) || NAMED_FOR_MACHINES.test(filename)) return []
  const isCited = isRelated && headers.some(({ name }) => /^(?:content-id|x-attachment-id)$/i.test(name))
  return [{ message, part: partId, id, ...named({ name: filename, mimetype: mimeType }), size, isInside: isCited }]
}
const FITS: Record<PaperKind, (one: Paper) => boolean> = {
  any: () => true,
  pdf: ({ kind }) => kind === 'pdf',
  picture: ({ kind }) => isAnyPicture(kind),
}
export function papersIn(payload: Part | null | undefined, message: string, kind: PaperKind): Paper[] {
  const all = payload ? liesIn(payload, message) : [],
    outside = all.filter((one) => !one.isInside),
    // Only when there's nothing else. Otherwise somebody's logo would lie beside the contract.
    its = outside.length ? outside : all.filter((one) => isAnyPicture(one.kind) && one.size >= A_PHOTO_BYTES)
  return its.filter(FITS[kind]).map(({ isInside: _, ...one }) => one)
}
