// A password or a code: kept nowhere, sent nowhere. Talking about one is no secret: "I forgot my password" can be written to anybody.
import { refusesMemory } from '../../memory/told.ts'
import { isSecret } from '../../memory/never.ts'
import type { Taker } from '../here.ts'

const GIVES =
    /\b(?:pass\s?(?:word|code|phrase)|pin|code|combination|key)s?(?: (?:for|to|of|at|on) [\w'’ ]{1,24}?)?\s*(?:\bis\b|[:=])\s*\S/i,
  ASKS =
    /\b(?:what(?:s|’s|'s| is| was)|tell me|type|enter|fill in|show me)\b.{0,20}\b(?:my|our|the)\b.{0,20}\b(?:pass\s?(?:word|code)|pin|code)\b/i,
  /** "The code for the front door is 4471." `isSecret` only knows "door code". */
  OPENS_A_DOOR =
    /\b(?:code|combination|key)\b (?:for|to|of) (?:the |my |our )?[\w ]{0,20}\b(?:door|gate|house|building|garage|safe|alarm|locker|wi-?fi)\b[^.?!]{0,12}?(?:\bis\b|[:=])\s*\S/i
const isOne = (words: string) =>
  refusesMemory(words) ||
  OPENS_A_DOOR.test(words) ||
  (isSecret(words) && (GIVES.test(words) || ASKS.test(words) || !/[a-z]{3}/i.test(words)))

export const secret: Taker = ({ words }, { now }) =>
  isOne(words) || now.password === true ? { is: 'refused' } : undefined
