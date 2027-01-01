// Somebody hears it: the words of a letter, said by a voice. The sound is kept nowhere. It's made again when it's asked for.
import { SAID_WITHIN_MS, toSay, type ToSay } from '@kakite/core/asking/answers'
import { Fault } from '@kakite/core/faults'
import { giveBack, take, type Asker } from './limits.ts'
import { saidNo, speak } from './sign-speak.ts'

/** What comes back is 48 kilobits a second, always. */
const BYTES_A_SECOND = 6_000
/** Slower than anybody talks, so room is taken for all of it. */
const LETTERS_A_SECOND = 10
/** From Sign-Speak's price page, 29 December 2026: 3 cents a minute. */
const MICROS_A_SECOND = 500

export async function sayIt(who: Asker, { words, voice }: ToSay): Promise<ArrayBuffer> {
  const said = toSay(words)
  // Only a 🎉, for example.
  if (!/[\p{L}\p{N}]/u.test(said)) throw new Fault('nothing-to-say')
  const most = Math.ceil(said.length / LETTERS_A_SECOND),
    id = await take(who, 'speaking', most)
  // Broken off halfway, nobody says what it cost. So all of it stays counted.
  let seconds = most
  try {
    const sound = await speak(said, voice, SAID_WITHIN_MS)
    seconds = Math.ceil(sound.byteLength / BYTES_A_SECOND)
    return sound
  } catch (error) {
    if (saidNo(error)) seconds = 0
    throw error
  } finally {
    await giveBack(id, who.id, seconds, seconds * MICROS_A_SECOND)
  }
}
