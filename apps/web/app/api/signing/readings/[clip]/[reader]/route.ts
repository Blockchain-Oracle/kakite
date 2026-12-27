import { type Reading, SigningError, reader } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { readingId } from '@/server/ledger'
import { reply } from '@/server/reply'
import { checkReading } from '@/server/sign-speak'

/** How a reading is going, for the person who asked for it and nobody else. */
export const GET = (request: Request, { params }: RouteContext<'/api/signing/readings/[clip]/[reader]'>) =>
  reply(request, async (who): Promise<Reading> => {
    const { clip, reader: by } = await params
    const known = reader.safeParse(by)
    if (!known.success) throw new SigningError('unknown')
    const [books, id] = [ledger(), readingId(who, clip, known.data)]
    const job = books.reading(id, who)?.job
    if (!job) throw new SigningError('clip-gone')
    const reading = await checkReading(job, who.pool)
    if (reading.status === 'failed') books.readingFailed(id)
    if (reading.status !== 'done') return reading
    if (reading.seconds !== undefined) books.readingDone(id, reading.seconds)
    return { status: 'done', words: reading.words }
  })
