// What one page has and the other hasn't, and where the same words look different. Both are what `see` gives.
const missing = (from, to) => from.filter((one) => !to.includes(one))

export function differences(want, have, mayDiffer = []) {
  const found = []
  const names = ({ press }) => press.map((one) => one.name).filter((one) => !mayDiffer.includes(one))
  const lines = ({ words, press }) =>
    Object.keys(words).filter((one) => !mayDiffer.includes(one) && !press.some((button) => button.name === one))
  for (const [what, list] of [
    ['missing to press', missing(names(want), names(have))],
    ['to press, but not in the prototype', missing(names(have), names(want))],
    ['missing words', missing(lines(want), lines(have))],
    ['words that aren’t in the prototype', missing(lines(have), lines(want))],
  ])
    if (list.length) found.push(`${what}: ${list.join(' | ')}`)
  for (const one of have.press)
    if (one.under) found.push(`“${one.name}” can’t be pressed: “${one.under}” lies on top of it`)
  for (const [word, theirs] of Object.entries(want.words)) {
    const mine = have.words[word]
    if (!mine) continue
    const wrong = ['font', 'weight', 'colour']
      .filter((key) => theirs[key] !== mine[key])
      .map((key) => `${key} ${mine[key]}, not ${theirs[key]}`)
    if (Math.abs(theirs.size - mine.size) > Math.max(1, theirs.size * 0.05))
      wrong.push(`size ${mine.size}, not ${theirs.size}`)
    const off = Math.max(Math.abs(theirs.box[0] - mine.box[0]), Math.abs(theirs.box[1] - mine.box[1]))
    if (off > 24) wrong.push(`${off} pixels away from its place`)
    if (wrong.length) found.push(`“${word}”: ${wrong.join('; ')}`)
  }
  return found
}
