import { Fault } from '@kakite/core/faults'
import { MOST_SOUND_BYTES } from '@kakite/server/ai/hear'

/** One sentence. Looked at before it's read, so nobody can fill the server with one big sound. */
export async function soundIn(request: Request) {
  if (!(Number(request.headers.get('content-length') ?? Infinity) <= MOST_SOUND_BYTES))
    throw new Fault('not-understood')
  return Buffer.from(await request.arrayBuffer())
}
