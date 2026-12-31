// Writes packages/core/src/language-names.ts: every language Node has a name for. Browsers know far fewer: Chrome has never heard of Nigerian Pidgin.
// Run it again only when the names get better: node scripts/language-names.mjs
import { writeFileSync } from 'node:fs'

/** Signed, or not a language at all. */
const NOT_WRITTEN = new Set(['ase', 'mul', 'zxx', 'und', 'mis', 'zbl'])
/** Nobody writes to their landlord in these. */
const LONG_GONE =
  /^(Ancient|Old|Middle|Classical|Early) |Akkadian|Gothic|Hittite|Phoenician|Sumerian|Ugaritic|Avestan|Elamite|Prussian|Knaanic|Ligurian Ancient/
/** What people call it themselves, where the list has another word. */
const CALLED = { tw: ['Twi', 'Twi'] }
const LETTERS = [...'abcdefghijklmnopqrstuvwxyz'],
  two = LETTERS.flatMap((a) => LETTERS.map((b) => a + b))
const name = (code, into) => new Intl.DisplayNames([into], { type: 'language', fallback: 'none' }).of(code)
const big = (words, code) => words.charAt(0).toLocaleUpperCase(code) + words.slice(1)

const lines = [...two, ...two.flatMap((start) => LETTERS.map((c) => start + c))].flatMap((code) => {
  if (NOT_WRITTEN.has(code) || Intl.getCanonicalLocales(code)[0] !== code) return []
  const [english, own] = CALLED[code] ?? [name(code, 'en'), name(code, code)]
  if (!english || LONG_GONE.test(english)) return []
  return [
    [
      code,
      english,
      own && big(own, code) !== english && Intl.DisplayNames.supportedLocalesOf(code).length ? big(own, code) : '',
    ]
      .join('|')
      .replace(/\|$/, ''),
  ]
})
const seen = new Set(),
  all = lines.filter((line) => {
    const english = line.split('|')[1]
    return !seen.has(english) && seen.add(english)
  })
writeFileSync(
  new URL('../packages/core/src/language-names.ts', import.meta.url),
  `// Written by scripts/language-names.mjs: its short name, its English name, and what it calls itself.\nexport const NAMES = \`\n${all.join('\n')}\n\`\n`,
)
console.log(all.length)
