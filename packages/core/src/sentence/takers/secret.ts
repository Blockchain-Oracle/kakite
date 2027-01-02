// A password or a code: kept nowhere, sent nowhere. Talking about one is no secret: "I forgot my password" can be written to anybody.
import { refusesMemory } from '../../memory/told.ts'
import { isSecret } from '../../memory/never.ts'
import { isInBox, type Here, type Taker } from '../here.ts'
import { orderIn } from '../order-in.ts'

const GIVES =
    /\b(?:pass\s?(?:word|code|phrase)|pin|code|combination|key)s?(?: (?:for|to|of|at|on) [\w'’ ]{1,24}?)?\s*(?:\bis\b|[:=])\s*\S/i,
  ASKS =
    /\b(?:what(?:s|’s|'s| is| was)|tell me|type|enter|fill in|show me)\b.{0,20}\b(?:my|our|the)\b.{0,20}\b(?:pass\s?(?:word|code)|pin|code)\b/i,
  /** "The code for the front door is 4471." `isSecret` only knows "door code". */
  OPENS_A_DOOR =
    /\b(?:code|combination|key)\b (?:for|to|of) (?:the |my |our )?[\w ]{0,20}\b(?:door|gate|house|building|garage|safe|alarm|locker|wi-?fi)\b[^.?!]{0,12}?(?:\bis\b|[:=])\s*\S/i
/** The code of a booking opens nothing. */
const OF_A_BOOKING =
  /\b(?:confirmation|booking|reservation) (?:codes?|numbers?)\b.*\b(?:hotel|flight|train|trip|stay|booking|reservation|tickets?|order|table)\b/i
const isOne = (words: string) =>
  refusesMemory(words) ||
  OPENS_A_DOOR.test(words) ||
  (isSecret(words) && !OF_A_BOOKING.test(words) && (GIVES.test(words) || ASKS.test(words) || !/[a-z]{3}/i.test(words)))

/** "What's my sign-in code?" They don't give one, they wait for one. It isn't read out either, and they're shown where it came. */
const isWaitedFor = (words: string, here: Here) =>
  orderIn(words, { now: here.at, zone: here.zone, isInBox: isInBox(here) })?.deed === 'code'

export const secret: Taker = ({ words }, here) =>
  here.now.password === true || (isOne(words) && !isWaitedFor(words, here)) ? { is: 'refused' } : undefined
