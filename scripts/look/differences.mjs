// What one page has and the other hasn't, and where the same words look different. Both are what `see` gives.
const missing = (from, to) => from.filter((one) => !to.includes(one))
/** Points on the screen. Under that nobody sees it. */
const AWAY = 12

/** Only a name for somebody who can't see it. The prototype's own small picture has none. */
const KNOWN = ['Expand camera']
const onlyIn = (where, { words, press }) => ({
  words: Object.fromEntries(Object.entries(words).filter(([, one]) => one.in === where)),
  press: press.filter((one) => one.in === where),
})

export function differences(prototype, ours) {
  const found = [],
    [want, have] = ours.onlyShape ? [prototype, ours].map((one) => onlyIn('shape', one)) : [prototype, ours]
  const names = ({ press }) => [...new Set(press.map((one) => one.name))]
  const lines = ({ words, press }) => Object.keys(words).filter((one) => !press.some((button) => button.name === one))
  for (const [what, list] of [
    ['missing to press', missing(names(want), names(have))],
    ['to press, but not in the prototype', missing(names(have), [...names(want), ...KNOWN])],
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
    if (Math.abs(theirs.size - mine.size) > 0.5) wrong.push(`size ${mine.size}, not ${theirs.size}`)
    if (theirs.in !== mine.in) wrong.push(`in the ${mine.in}, not in the ${theirs.in}`)
    else {
      const [across, down] = [0, 1].map((i) => mine.box[i] - theirs.box[i])
      if (Math.max(Math.abs(across), Math.abs(down)) > AWAY)
        wrong.push(`${across} across and ${down} down from its place`)
    }
    if (wrong.length) found.push(`“${word}”: ${wrong.join('; ')}`)
  }
  return found
}
