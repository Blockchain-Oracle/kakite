// A sentence that isn't English, written down by OpenAI, which finds the language itself.
// Why not the step before: the Mac and the browser hear one language at a time, and only when they're told which. Nobody is ever asked that.
// Only the sound of that one sentence goes there, and no names with it. At this address they keep nothing.
import { Fault } from '@kakite/core/faults'
import { RATE } from '@kakite/core/hearing/heights'
import { SECOND } from '@kakite/core/hearing/numbers'
import type { HeardAgain } from '@kakite/core/hearing/second'
import { secondsIn } from '@kakite/core/hearing/wav'
import { asLanguage, baseOf, ENGLISH } from '@kakite/core/languages'
import { FREE_BEFORE_SIGN_IN, MICROS_IN_A_DOLLAR } from '@kakite/core/limits'
import { z } from 'zod'
import { giveBack, take, type Asker } from '../limits.ts'
import { said, send } from '../openai.ts'
import { known } from '../people.ts'

const HEARER = 'gpt-transcribe'
/** From the price page, 1 January 2027. */
const DOLLARS_A_MINUTE = 0.0045,
  A_MINUTE_S = 60
/** Whoever asks gives up a moment later. */
const WITHIN_MS = SECOND.waitsMs - 500
const Heard = z.object({
  text: z.string(),
  languages: z.array(z.object({ code: z.string() })).default([]),
})

/** One sentence and a little around it. */
export const MOST_SOUND_BYTES = ((SECOND.keepsMs + 5_000) / 1_000) * RATE * 2
/** Ours always look like this, and nothing else is sent on. */
const isOurs = (file: Buffer) =>
  file.subarray(0, 4).toString('latin1') === 'RIFF' &&
  file.subarray(8, 12).toString('latin1') === 'WAVE' &&
  file.readUInt16LE(22) === 1 &&
  file.readUInt32LE(24) === RATE

export async function hearAgain(who: Asker, file: Buffer): Promise<HeardAgain> {
  if (file.length > MOST_SOUND_BYTES || secondsIn(file.length, RATE) <= 0 || !isOurs(file))
    throw new Fault('not-understood')
  const { worked } = await known(who.id)
  if (who.guest && worked >= FREE_BEFORE_SIGN_IN) throw new Fault('sign-in-first')
  const costs = Math.ceil((secondsIn(file.length, RATE) / A_MINUTE_S) * DOLLARS_A_MINUTE * MICROS_IN_A_DOLLAR),
    id = await take(who, 'thinking', costs),
    signal = AbortSignal.timeout(WITHIN_MS),
    wanted = new FormData()
  wanted.set('model', HEARER)
  wanted.set('file', new Blob([new Uint8Array(file)], { type: 'audio/wav' }), 'sentence.wav')
  let micros = 0
  try {
    const got = await send(wanted, signal)
    micros = costs
    const heard = Heard.safeParse(await got.json().catch(() => undefined))
    if (!heard.success) throw new Fault('openai-down', said('unexpected answer'))
    const all = heard.data.languages.flatMap(({ code }) => asLanguage(code) ?? []),
      // Two in one sentence: then it has to be put into English all the same.
      language = all.find((one) => baseOf(one) !== ENGLISH) ?? all[0]
    return { words: heard.data.text.trim(), ...(language && { language }) }
  } finally {
    // Broken off halfway, nobody says if it was heard. So it stays counted.
    await giveBack(id, who.id, signal.aborted ? costs : micros, micros)
  }
}
