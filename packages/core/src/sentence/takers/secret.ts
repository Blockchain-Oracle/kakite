// A password or a code: nobody here keeps one, and nobody gives one out. In words of theirs to somebody it's theirs to write (rule 28). Talking about one is no secret: "I forgot my password" can be written to anybody.
import { givesSecret, isAboutSecret } from '../../memory/never.ts'
import { refusesMemory } from '../../memory/told.ts'
import { isInBox, type Here, type Taker } from '../here.ts'
import { orderIn } from '../order-in.ts'

const ASKS =
    /\b(?:what(?:s|’s|'s| is| was)|tell me|type|enter|fill in|show me)\b.{0,20}\b(?:my|our|the)\b.{0,20}\b(?:pass\s?(?:word|code)|pin|code)\b/i,
  TO_SOMEBODY =
    /^(?:(?:please|can you|could you),? )*(?:tell|text|message|email|write|let|send)\b(?! me\b| it\b| this\b)/i

/** A rule knows what to do with it: "What's my sign-in code?" waits for one, and "Tell Maya the door code is 4471" is for her. */
const hasItsOwnWay = (words: string, here: Here) =>
  ['code', 'tell'].includes(
    orderIn(words, { now: here.at, zone: here.zone, isInBox: isInBox(here), people: here.people })?.deed ?? '',
  )

export const secret: Taker = ({ words }, here) => {
  // Whatever it is, that box is for their own hands.
  if (here.now.password === true) return { is: 'refused', isBox: true }
  if (refusesMemory(words)) return { is: 'refused' }
  const gives = givesSecret(words)
  if (!gives && !(isAboutSecret(words) && ASKS.test(words))) return undefined
  // Somebody's letter lies open, a card waits, or they were asked: it belongs to that.
  if (here.answers || here.card || here.question || hasItsOwnWay(words, here)) return undefined
  if (isInBox(here)) return gives ? { is: 'box', does: 'write' } : undefined
  return gives && TO_SOMEBODY.test(words) ? { is: 'letter' } : { is: 'refused' }
}
