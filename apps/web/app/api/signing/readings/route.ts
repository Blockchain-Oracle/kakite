import { CLIP_SLACK_S, LONGEST_TURN_MS } from '@app/core/constants/signing'
import { SigningError, readingRequest } from '@app/core/signing/contract'
import { measureClip } from '@app/core/signing/measure'
import { isKeptForJudges } from '@/server/account'
import { wholeClip } from '@/server/clips'
import { ledger } from '@/server/db'
import { readingId } from '@/server/ledger'
import { reply } from '@/server/reply'
import { startReading } from '@/server/sign-speak'

const LONGEST_TURN_S = LONGEST_TURN_MS / 1_000

/** Has one reader read a clip that was sent up before. Asking again returns the same reading, and is never paid twice. */
export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = readingRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('bad-video')
    const { clip, pieces, type, reader, isCheck, hint } = wanted.data
    const [books, id] = [ledger(), readingId(who, clip, reader)]
    const left = () => ({ left: books.leftToday(who, Date.now()) })
    if (books.reading(id, who)?.job) return left()
    if (isKeptForJudges(who.pool)) throw new SigningError('day-used')

    const bytes = await wholeClip(who, clip, pieces)
    const { seconds, hasSound } = await measureClip(new Blob([bytes], { type }))
    // Only the picture is read, so sound has no business leaving anyone's device.
    if (hasSound) throw new SigningError('bad-video')
    if (seconds > LONGEST_TURN_S + CLIP_SLACK_S) throw new SigningError('too-long')

    const refused = books.startReading(id, who, seconds, isCheck ? LONGEST_TURN_S : 0)
    if (refused) throw new SigningError(refused)
    const attempt = books.reading(id, who)?.attempt ?? 0
    const job = await startReading({ bytes, mimeType: type, key: `${id}.${attempt}`, reader, hint, pool: who.pool }).catch(
      (error: unknown) => {
        books.readingDone(id, 0)
        throw error
      },
    )
    books.keepJob(id, job.id)
    return left()
  }, 202)
