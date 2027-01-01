// Only what this person wrote this time. Every mail program puts what was said before under it, each in its own way, and in the language of whoever uses it.
// crisp-oss/email-reply-parser knows the sentence above it in some twenty languages. Ours goes by its shape: it ends in a colon, and lines with ">" come after it.

const QUOTED = /^\s*>/,
  /** "On Friday, Maya wrote:" can be broken into three lines. */ MOST_ABOVE = 3,
  /** Outlook: a line, or a title between dashes, and then who, when, to whom and about what. */
  RULE = /^\s*(?:_{10,}|\*?-{2,}\s?[^-\n]{3,60}\s?-{2,}\*?)\s*$/,
  FIELD = /^\s*\*?[\p{L}\p{M} ]{2,20}\*?\s?[:：]\*?\s*\S/u,
  FIELDS = 3,
  /** Everybody's sign for it, since the eighties. */ SIGNATURE = /^-- ?$/

/** Who it was from, when, to whom: so many of them under each other are no sentence of theirs. */
const isHead = (lines: readonly string[], at: number) =>
  lines.slice(at, at + FIELDS).length === FIELDS &&
  lines.slice(at, at + FIELDS).every((line) => FIELD.test(line)) &&
  lines.slice(at, at + FIELDS + 2).some((line) => line.includes('@'))

/** Where the sentence above the quote begins. It says when that was. A sentence of theirs that only ends in a colon stays. */
function aboveQuote(lines: readonly string[], quote: number) {
  let last = quote - 1
  while (last >= 0 && !lines[last]!.trim()) last--
  if (last < 0 || !/[:：]\s*$/.test(lines[last]!)) return quote
  for (const when of [/\d{4}/, /\d/])
    for (let first = last; first > last - MOST_ABOVE && lines[first]?.trim(); first--)
      if (when.test(lines[first]!)) return first
  return quote
}

export function onlyTheirs(text: string) {
  const lines = text.replaceAll('\r\n', '\n').replaceAll('\u00A0', ' ').split('\n')
  let end = lines.length
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (
      SIGNATURE.test(line) ||
      (RULE.test(line) && isHead(lines, nextSaid(lines, i + 1))) ||
      (i > 0 && !lines[i - 1]!.trim() && isHead(lines, i))
    ) {
      end = i
      break
    }
    // Somebody who answers between the quoted lines still says something under them.
    if (QUOTED.test(line) && lines.slice(i).every((one) => QUOTED.test(one) || !one.trim())) {
      end = aboveQuote(lines, i)
      break
    }
  }
  return lines
    .slice(0, end)
    .join('\n')
    .replaceAll(/[ \t]+\n/g, '\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim()
}
const nextSaid = (lines: readonly string[], from: number) => {
  let at = from
  while (at < lines.length && !lines[at]!.trim()) at++
  return at
}
