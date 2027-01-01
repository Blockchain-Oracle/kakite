// A whole page, on its way into somebody's own document. The brain writes it in Markdown, and every app wants it in another form: a browser takes HTML, Word and TextEdit take RTF, and a plain box takes words.
// It has no pictures and no hidden parts: a picture is an address, and pasting it would tell somebody that it was read.
import { lexer, type MarkedToken, type Token, type Tokens } from 'marked'

type Bit = { text: string; bold?: boolean; slanted?: boolean; gone?: boolean; code?: boolean; to?: string }
type Row = { bits: Bit[]; inner: List[] }
type List = { isNumbered: boolean; from: number; rows: Row[] }
type Block =
  | { is: 'words'; bits: Bit[]; level?: number; isQuote?: boolean }
  | { is: 'list'; list: List }
  | { is: 'table'; rows: Bit[][][] }
  | { is: 'code'; text: string }
  | { is: 'line' }

/* ---------- what's in it ---------- */

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const letters = (text: string) =>
  text.replaceAll(
    /&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]+));/gi,
    (all, ten?: string, sixteen?: string, name?: string) => {
      const code = ten ? Number(ten) : sixteen ? Number.parseInt(sixteen, 16) : 0
      return code && code <= 0x10_ffff
        ? String.fromCodePoint(code).replaceAll(HIDDEN, '')
        : (NAMED[name?.toLowerCase() ?? ''] ?? all)
    },
  )
/** These only say how it looks. Everything else in <these> is somebody's words: "Dear <name>". */
const LOOKS_ONLY = /<\/?(?:b|i|u|em|strong|span|p|div|sub|sup|small|mark|font|center|a)(?:\s[^>]*)?>|<!--.*?-->/gis
const fromTags = (text: string) => letters(text.replaceAll(/<br\s*\/?>/gi, '\n').replaceAll(LOOKS_ONLY, ''))
/** Only these lead somewhere a person would go. */
const LEADS = /^(?:https?:\/\/|mailto:|tel:)/i

function bitsOf(tokens: Token[] = [], as: Omit<Bit, 'text'> = {}): Bit[] {
  return (tokens as MarkedToken[])
    .flatMap((token): Bit[] => {
      switch (token.type) {
        case 'strong':
          return bitsOf(token.tokens, { ...as, bold: true })
        case 'em':
          return bitsOf(token.tokens, { ...as, slanted: true })
        case 'del':
          return bitsOf(token.tokens, { ...as, gone: true })
        case 'link':
          return bitsOf(token.tokens, { ...as, ...(LEADS.test(token.href) && { to: token.href }) })
        case 'codespan':
          return [{ ...as, code: true, text: token.text }]
        case 'br':
          return [{ ...as, text: '\n' }]
        case 'checkbox':
          return [{ ...as, text: token.checked ? '☑ ' : '☐ ' }]
        case 'html':
          return [{ ...as, text: fromTags(token.text) }]
        case 'escape':
        case 'image':
          return [{ ...as, text: token.text }]
        case 'text':
          return token.tokens ? bitsOf(token.tokens, as) : [{ ...as, text: letters(token.text) }]
        default:
          return 'tokens' in token && token.tokens
            ? bitsOf(token.tokens, as)
            : 'text' in token
              ? [{ ...as, text: String(token.text) }]
              : []
      }
    })
    .filter(({ text }) => text)
}
const listOf = ({ ordered, start, items }: Tokens.List): List => ({
  isNumbered: ordered,
  from: Number(start) || 1,
  rows: items.map(({ tokens }) => {
    const own = tokens.filter(({ type }) => type !== 'list' && type !== 'space')
    return {
      bits: own.flatMap((token, i) => [
        ...(i && token.type !== 'checkbox' && own[i - 1]!.type !== 'checkbox' ? [{ text: '\n' }] : []),
        ...bitsOf([token]),
      ]),
      inner: tokens.filter((token): token is Tokens.List => token.type === 'list').map(listOf),
    }
  }),
})
const blocksOf = (tokens: Token[], isQuote = false): Block[] =>
  (tokens as MarkedToken[]).flatMap((token): Block[] => {
    switch (token.type) {
      case 'heading':
        return [{ is: 'words', level: token.depth, bits: bitsOf(token.tokens) }]
      case 'list':
        return [{ is: 'list', list: listOf(token) }]
      case 'table':
        return [
          {
            is: 'table',
            rows: [token.header, ...token.rows].map((row) =>
              row.map((cell) => bitsOf(cell.tokens, cell.header ? { bold: true } : {})),
            ),
          },
        ]
      case 'code':
        return [{ is: 'code', text: token.text }]
      case 'hr':
        return [{ is: 'line' }]
      case 'blockquote':
        return blocksOf(token.tokens, true)
      case 'space':
      case 'def':
        return []
      default: {
        const bits = bitsOf([token])
        return bits.some(({ text }) => text.trim()) ? [{ is: 'words', bits, ...(isQuote && { isQuote }) }] : []
      }
    }
  })

const textOf = (bits: Bit[]) =>
  bits
    .map(({ text }) => text)
    .join('')
    .trim()
/** Arabic and Hebrew are read from the right, and the first letter says so. */
const RIGHT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u,
  A_LETTER = /\p{L}/u
const isFromRight = (text: string) => RIGHT.test(A_LETTER.exec(text)?.[0] ?? '')

/* ---------- for a browser ---------- */

const safe = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const htmlBits = (bits: Bit[]) =>
  bits
    .map(({ text, bold, slanted, gone, code, to }) =>
      [
        [bold, 'strong'],
        [slanted, 'em'],
        [gone, 's'],
        [code, 'code'],
      ]
        .reduce((inner, [is, tag]) => (is ? `<${tag}>${inner}</${tag}>` : inner), safe(text).replaceAll('\n', '<br>'))
        .replace(/^.*$/s, (inner) => (to ? `<a href="${safe(to)}">${inner}</a>` : inner)),
    )
    .join('')
const way = (text: string) => (isFromRight(text) ? ' dir="rtl"' : '')
const htmlList = ({ isNumbered, from, rows }: List): string => {
  const tag = isNumbered ? 'ol' : 'ul'
  return `<${tag}${isNumbered && from !== 1 ? ` start="${from}"` : ''}>${rows.map(({ bits, inner }) => `<li${way(textOf(bits))}>${htmlBits(bits)}${inner.map(htmlList).join('')}</li>`).join('')}</${tag}>`
}
const htmlBlock = (block: Block): string => {
  if (block.is === 'line') return '<hr>'
  if (block.is === 'code') return `<pre><code>${safe(block.text)}</code></pre>`
  if (block.is === 'list') return htmlList(block.list)
  if (block.is === 'table')
    return `<table><tbody>${block.rows.map((row) => `<tr>${row.map((cell) => `<td${way(textOf(cell))}>${htmlBits(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  const tag = block.level ? `h${block.level}` : 'p',
    inner = `<${tag}${way(textOf(block.bits))}>${htmlBits(block.bits)}</${tag}>`
  return block.isQuote ? `<blockquote>${inner}</blockquote>` : inner
}

/* ---------- for Word, Pages and TextEdit ---------- */

const rtfText = (text: string) =>
  [...text]
    .map((letter) =>
      '\\{}'.includes(letter)
        ? `\\${letter}`
        : letter === '\n'
          ? '\\line '
          : letter === '\t'
            ? '\\tab '
            : letter >= ' ' && letter <= '~'
              ? letter
              : Array.from({ length: letter.length }, (_, i) => `\\u${(letter.charCodeAt(i) << 16) >> 16} `).join(''),
    )
    .join('')
const rtfBits = (bits: Bit[]) =>
  bits
    .map(({ text, bold, slanted, gone, code, to }) => {
      // After a mark comes one space that isn't there. Without a mark it would be.
      const marks = `${bold ? '\\b' : ''}${slanted ? '\\i' : ''}${gone ? '\\strike' : ''}${code ? '\\f1' : ''}${to ? '\\ul\\cf2' : ''}`,
        its = marks ? `{${marks} ${rtfText(text)}}` : rtfText(text)
      return to ? `{\\field{\\*\\fldinst{HYPERLINK "${rtfText(to.replaceAll('"', '%22'))}"}}{\\fldrslt${its}}}` : its
    })
    .join('')
/** Twice the size in points, as this kind of text counts it. */
const SIZES = [48, 36, 30, 26, 24, 24],
  USUAL_SIZE = 24,
  A_STEP = 360,
  DEEPEST = 8,
  PAGE_WIDE = 9_000
const side = (text: string) => (isFromRight(text) ? '\\rtlpar\\qr' : '')

/** Its lists stand in a table at the top, each with its own number, so that every numbered list begins again. */
type Lists = { kinds: Pick<List, 'isNumbered' | 'from'>[] }[]
function rtfList(list: List, lists: Lists): string[] {
  const kinds: Lists[number]['kinds'] = [],
    its = lists.push({ kinds })
  const rows = ({ rows: all, isNumbered, from }: List, deep: number): string[] => {
    kinds[deep] ??= { isNumbered, from }
    const left = (deep + 1) * 2 * A_STEP
    return all.flatMap(({ bits, inner }, i) => [
      `\\pard\\plain${side(textOf(bits))}\\tx${left - A_STEP}\\tx${left}\\li${left}\\fi-${A_STEP}\\sa60\\ls${its}\\ilvl${deep}\\f0\\fs${USUAL_SIZE} {\\listtext\\tab ${isNumbered ? `${from + i}.` : '\\u8226 '}\\tab }${rtfBits(bits)}\\par`,
      ...inner.flatMap((one) => rows(one, Math.min(deep + 1, DEEPEST))),
    ])
  }
  return rows(list, 0)
}
const rtfTable = (rows: Bit[][][]) => {
  const across = Math.max(...rows.map(({ length }) => length)),
    edge = ['t', 'l', 'b', 'r'].map((at) => `\\clbrdr${at}\\brdrs\\brdrw10`).join('')
  const cells = Array.from(
    { length: across },
    (_, i) => `${edge}\\cellx${Math.round((PAGE_WIDE / across) * (i + 1))}`,
  ).join('')
  return rows.map(
    (row) =>
      `\\trowd\\trgaph108\\trleft0${cells}${Array.from({ length: across }, (_, i) => `\\pard\\plain${side(textOf(row[i] ?? []))}\\intbl\\f0\\fs${USUAL_SIZE} ${rtfBits(row[i] ?? [])}\\cell`).join('')}\\row`,
  )
}
function rtfBlock(block: Block, lists: Lists): string[] {
  if (block.is === 'list') return rtfList(block.list, lists)
  if (block.is === 'table') return [...rtfTable(block.rows), `\\pard\\plain\\f0\\fs${USUAL_SIZE}\\par`]
  if (block.is === 'line') return ['\\pard\\plain\\brdrb\\brdrs\\brdrw10\\sa160\\par']
  if (block.is === 'code') return [`\\pard\\plain\\sa160\\f1\\fs22 ${rtfText(block.text)}\\par`]
  const { level, bits, isQuote } = block,
    text = side(textOf(bits))
  return level
    ? [
        `\\pard\\plain\\s${level}${text}\\outlinelevel${level - 1}\\keepn\\sb200\\sa100\\f0\\b\\fs${SIZES[level - 1]} ${rtfBits(bits)}\\par`,
      ]
    : [`\\pard\\plain${text}${isQuote ? `\\li${2 * A_STEP}\\i` : ''}\\sa160\\f0\\fs${USUAL_SIZE} ${rtfBits(bits)}\\par`]
}
const level = ({ isNumbered, from }: Lists[number]['kinds'][number], deep: number) => {
  const kind = isNumbered ? 0 : 23,
    two = `\\'0${deep}`,
    left = (deep + 1) * 2 * A_STEP
  return `{\\listlevel\\levelnfc${kind}\\levelnfcn${kind}\\leveljc0\\leveljcn0\\levelfollow0\\levelstartat${from}\\levelspace0\\levelindent0{\\*\\levelmarker \\{${isNumbered ? 'decimal' : 'disc'}\\}${isNumbered ? '.' : ''}}{\\leveltext${isNumbered ? `\\'02${two}.` : "\\'01\\u8226 "};}{\\levelnumbers${isNumbered ? "\\'01" : ''};}\\fi-${A_STEP}\\li${left}\\lin${left} }`
}
const rtfHead = (lists: Lists) =>
  [
    '{\\rtf1\\ansi\\ansicpg1252\\uc0\\deff0{\\fonttbl{\\f0\\fswiss\\fcharset0 Helvetica;}{\\f1\\fmodern\\fcharset0 Menlo-Regular;}}{\\colortbl;\\red0\\green0\\blue0;\\red0\\green90\\blue200;}',
    `{\\stylesheet{\\s0 Normal;}${SIZES.map((size, i) => `{\\s${i + 1}\\sbasedon0\\snext0\\outlinelevel${i}\\b\\fs${size} heading ${i + 1};}`).join('')}}`,
    ...(lists.length
      ? [
          `{\\*\\listtable${lists.map(({ kinds }, i) => `{\\list\\listtemplateid${i + 1}\\listhybrid${kinds.map(level).join('')}{\\listname ;}\\listid${i + 1}}`).join('')}}`,
          `{\\*\\listoverridetable${lists.map((_, i) => `{\\listoverride\\listid${i + 1}\\listoverridecount0\\ls${i + 1}}`).join('')}}`,
        ]
      : []),
  ].join('\n')

/* ---------- for a box that only takes words ---------- */

const wordsList = ({ isNumbered, from, rows }: List, deep = 0): string[] =>
  rows.flatMap(({ bits, inner }, i) => [
    `${'  '.repeat(deep)}${isNumbered ? `${from + i}.` : '-'} ${textOf(bits)}`,
    ...inner.flatMap((one) => wordsList(one, deep + 1)),
  ])
const wordsBlock = (block: Block) =>
  block.is === 'line'
    ? '———'
    : block.is === 'code'
      ? block.text
      : block.is === 'list'
        ? wordsList(block.list).join('\n')
        : block.is === 'table'
          ? block.rows.map((row) => row.map(textOf).join('\t')).join('\n')
          : textOf(block.bits)
const linesList = ({ rows }: List): string[] =>
  rows.flatMap(({ bits, inner }) => [textOf(bits), ...inner.flatMap(linesList)])

/** The same page in every form. `rtf` comes in two parts, so an empty line can still go in front of it. `lines` is how somebody knows it again: no app keeps the marks of a list the same way. */
export type PageForms = { html: string; rtf: { head: string; body: string }; words: string; lines: string[] }
/** Some of these do something where they land: in a terminal one can press a key. */
const HIDDEN = /(?![\n\t])\p{Cc}/gu
const read = (markdown: string) =>
  blocksOf(lexer(markdown.replaceAll('\r\n', '\n').replaceAll(HIDDEN, ''), { gfm: true }))
const bitsIn = (list: List): Bit[] => list.rows.flatMap(({ bits, inner }) => [...bits, ...inner.flatMap(bitsIn)])
/** Every address that something in it leads to, as the apps will get it. */
export const leadsTo = (markdown: string) =>
  read(markdown)
    .flatMap((block) =>
      block.is === 'list'
        ? bitsIn(block.list)
        : block.is === 'table'
          ? block.rows.flat(2)
          : block.is === 'words'
            ? block.bits
            : [],
    )
    .flatMap(({ to }) => to ?? [])

export function pageForms(markdown: string): PageForms {
  const blocks = read(markdown),
    lists: Lists = [],
    body = blocks.flatMap((block) => rtfBlock(block, lists)).join('\n')
  return {
    html: `<meta charset="utf-8">${blocks.map(htmlBlock).join('')}`,
    // The last line has no end of its own. Whatever stands behind the cursor goes on right there.
    rtf: { head: rtfHead(lists), body: `${body.replace(/\\par$/, '')}}` },
    words: blocks.map(wordsBlock).join('\n\n'),
    lines: blocks
      .flatMap((block) =>
        block.is === 'list'
          ? linesList(block.list)
          : block.is === 'table'
            ? block.rows.flat().map(textOf)
            : block.is === 'line'
              ? []
              : wordsBlock(block).split('\n'),
      )
      .filter(Boolean),
  }
}
