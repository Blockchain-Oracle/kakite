// What stands above your answer: somebody's own words, and of a long letter the part that asks for something.

/** Ends at their last question, and begins where a sentence begins. Without a question it's how the letter starts. Always one piece of it, as it stands there. */
export function askedIn(letter: string, most: number): string {
  const words = letter.trim()
  if (words.length <= most) return words
  const question = words.lastIndexOf('?') + 1
  if (!question) return toASentence(words.slice(0, most))
  const from = Math.max(0, question - most),
    part = words.slice(from, question)
  if (!from) return part
  const begins = /[.!?\n]\s+(?=\S)/.exec(part)
  return begins ? part.slice(begins.index + begins[0].length) : part.slice(part.indexOf(' ') + 1)
}
const toASentence = (part: string) =>
  (/^[^]*[.!?](?=\s|$)/.exec(part)?.[0] ?? part.slice(0, part.lastIndexOf(' '))).trim()
