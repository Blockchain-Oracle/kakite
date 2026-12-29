import { Fault } from '@kakite/core/faults'
import { PIECE_BYTES } from '@kakite/core/signing/numbers'
import { keepPiece } from '@kakite/server/signing'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const At = z.object({ film: z.uuid(), piece: z.coerce.number().int().min(0) })

export const PUT = forSomebody(async ({ request, who, at }) => {
  const { film, piece } = At.parse(at)
  // Looked at before it's read, so nobody can fill the server with one big piece.
  if (!(Number(request.headers.get('content-length') ?? Infinity) <= PIECE_BYTES)) throw new Fault('not-understood')
  await keepPiece(who, film, piece, Buffer.from(await request.arrayBuffer()))
})
