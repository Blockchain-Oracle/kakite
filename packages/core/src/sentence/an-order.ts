// Where an order begins: “open”, “tell”, “remind”, and “call Mum”, but not “a book” and not “he looks away”.

/** These are orders wherever they stand. */
const ORDERS =
    'put|tell|send|find|write|open|make|add|remind|ask|move|cancel|look|search|buy|turn|draw|create|delete|remove|take|save|share|reply|invite|schedule|let|get|give|read|close|pause|start|stop|pick|choose|rename|copy|translate|sort|clean|wake|pay|bring|keep|forget|remember|help|do|say|see|sign',
  /** These are things too: "a book", "the order". So they only count with something after them that an order has. */
  THINGS_TOO =
    'set|book|call|text|email|mail|message|note|order|plan|print|show|answer|check|change|play|post|mark|watch|file|list|track|name|pin',
  AFTER_IT =
    'a|an|the|my|me|him|her|them|it|this|that|these|us|our|your|his|their|all|every|everyone|everybody|up|for|to|if|when|what|where|who|how'
/** An order begins here. A name has a capital: "call Mum". */
export const BEGINS = new RegExp(
  String.raw`^(?:(?:please|also|then|just) )*(?:(?:${ORDERS})\b|(?:${THINGS_TOO}) (?:(?:${AFTER_IT})\b|\p{Lu}))`,
  'u',
)
/** The same for a sentence that has no capitals any more. */
export const AN_ORDER = `(?:(?:please|also|then|just) )*(?:(?:${ORDERS})\\b|(?:${THINGS_TOO}) (?:${AFTER_IT})\\b)`
/** Written to somebody in a chat, it can still have been for Kakite: nobody asks a friend to "make a birthday card for my mom". "Call me later" and "Find me there" are for the friend. */
const MEANT_FOR_IT =
  /^(?:please )?(?:(?:make|create|draw|design) (?:me )?(?:an?|one|two|three|some|my)\b|(?:find|look up|search for|schedule|translate|summari[sz]e) (?!me\b|us\b|out\b)\S|remind me\b|(?:add|put) .+ (?:to|in|into|on) my\b)/i
export const canBeForIt = (said: string) => MEANT_FOR_IT.test(said.trim())
/** The same for a part of it: "Yes, and put it in my calendar." */
export const partIsForIt = (said: string) =>
  said.split(/[.!?;]\s+|,?\s+(?:and|then)\s+|,\s+/).some((part) => canBeForIt(part))
/** "Tell him I'll come" is an answer to him, and not in these words. Whether "Ask Tola, he knows" is one, somebody has to read. */
export const passesOn = (said: string) =>
  /^(?:[Pp]lease )?(?:[Tt]ell|[Aa]sk|[Ll]et|[Aa]nswer|(?:[Ss]ay|[Rr]eply|[Ww]rite)(?: back)? to|[Ww]rite) (?:him|her|them|\p{Lu}\p{L}*)\b/u.test(
    said.trim(),
  )
/** "Open my calendar" and "Call Mum" are orders. "He looks away" isn't. */
export const beginsOrder = (said: string) => BEGINS.test(said.charAt(0).toLowerCase() + said.slice(1))
