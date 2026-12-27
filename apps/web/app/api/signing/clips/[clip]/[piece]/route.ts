import { MAX_PIECES, PIECE_BYTES } from '@app/core/constants/signing'
import { SigningError, clipId } from '@app/core/signing/contract'
import { keepPiece } from '@/server/clips'
import { reply } from '@/server/reply'

/** One piece of a clip. Sending the same piece again just replaces it. */
export const PUT = (request: Request, { params }: RouteContext<'/api/signing/clips/[clip]/[piece]'>) =>
  reply(request, async (who) => {
    const { clip, piece } = await params
    const place = Number(piece)
    if (!clipId.safeParse(clip).success || !Number.isInteger(place) || place < 0 || place >= MAX_PIECES)
      throw new SigningError('bad-video')
    const size = Number(request.headers.get('content-length'))
    if (!size || size > PIECE_BYTES) throw new SigningError('too-long')
    const bytes = new Uint8Array(await request.arrayBuffer())
    if (bytes.byteLength > PIECE_BYTES) throw new SigningError('too-long')
    await keepPiece(who, clip, place, bytes)
    return {}
  })
