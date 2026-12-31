import { factsIn } from '@kakite/core/signing/same-words'

/** Names, days, times, numbers and "not": what the signer sometimes gets wrong, and what hurts most then. */
export function Marked({ words }: { words: string }) {
  const facts = factsIn(words)
    .filter(Boolean)
    .toSorted((a, b) => b.length - a.length)
  if (!facts.length) return words
  const one = `(?:${facts.map((fact) => RegExp.escape(fact)).join('|')})`,
    found = new RegExp(`(?<![\\p{L}\\p{N}])(${one}(?: ${one})*)(?![\\p{L}\\p{N}])`, 'gu')
  return words.split(found).map((piece, i) => (i % 2 ? <b key={i}>{piece}</b> : piece))
}
