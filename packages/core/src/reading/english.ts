// Most letters are in English already, and then nothing has to be asked and nobody waits.

/** Common words that hardly any other language spells the same way. */
const COMMON = new Set(
  'the and you your of for with this that have has are will be been it its please not can could would from what when where if my our we they them there was were but about any should thanks thank hi hello dear before after i i’m i\'m don’t don\'t won’t can’t can\'t it’s it\'s'.split(' '),
)
const ENOUGH = { words: 2, share: 0.16 }

/** Only says yes when it's sure. Anything else is worth asking about. */
export function isSurelyEnglish(text: string) {
  const words = text.toLowerCase().match(/[\p{L}’']+/gu) ?? []
  const known = words.filter((word) => COMMON.has(word)).length
  return known >= ENOUGH.words && known / words.length >= ENOUGH.share
}
