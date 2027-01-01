// Looks into a finished file before it's kept, once something was read that others wrote. Whoever wrote that could have asked for a file that carries their words out when it's opened.
import { runsWhenOpened } from '@kakite/core/kept/file'
import { inflateRawSync } from 'node:zlib'
import { pagesIn } from './kinds.ts'

const A_MILLION = 1_000_000
/** A zip of a few letters can open into more than fits anywhere. */
const MOST_UNPACKED = 60 * A_MILLION,
  MOST_INSIDE = 2_000,
  DEEPEST = 3
const END = 0x06_05_4b_50,
  ENTRY = 0x02_01_4b_50,
  END_LONG = 22,
  ENTRY_LONG = 46,
  LONGEST_LAST_WORDS = 65_535

type Part = { name: string; bytes: Buffer }
const isZip = (bytes: Buffer) => bytes.subarray(0, 4).toString('latin1') === 'PK\u0003\u0004'
/** Word, Excel and slides are zips too, and so is a site with its pictures. */
function* partsOf(zip: Buffer): Generator<Part> {
  let end = zip.length - END_LONG,
    room = MOST_UNPACKED
  while (end >= 0 && zip.length - end <= END_LONG + LONGEST_LAST_WORDS && zip.readUInt32LE(end) !== END) end -= 1
  const many = zip.readUInt16LE(end + 10)
  if (many > MOST_INSIDE) throw new RangeError('too much in there')
  for (let at = zip.readUInt32LE(end + 16), i = 0; i < many; i += 1) {
    if (zip.readUInt32LE(at) !== ENTRY) throw new RangeError('not a whole zip')
    const packed = zip.readUInt16LE(at + 10) !== 0,
      size = zip.readUInt32LE(at + 20),
      long = zip.readUInt16LE(at + 28),
      begins = zip.readUInt32LE(at + 42),
      from = begins + 30 + zip.readUInt16LE(begins + 26) + zip.readUInt16LE(begins + 28),
      raw = zip.subarray(from, from + size)
    const bytes = packed ? inflateRawSync(raw, { maxOutputLength: room }) : raw
    room -= bytes.length
    yield { name: zip.toString('utf8', at + ENTRY_LONG, at + ENTRY_LONG + long), bytes }
    at += ENTRY_LONG + long + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
}

/** A sheet does these by itself, when it's opened. The last one starts a program. */
const FETCHES =
  /\b(?:webservice|image|import(?:data|xml|html|feed|range)|rtd|dde|call|register\.id|stockhistory)\s*\(|^\s*[=+@-][^\n]*\|\s*'?[^'\n]*'?!/im
/** Put together on the way, so nobody can see where it leads. */
const PUT_TOGETHER = /\bhyperlink\s*\((?!\s*"[^"]*"\s*[,)])/i
const FIELD_FETCHES = /\b(?:includepicture|includetext|import|dde(?:auto)?|link)\b/i
const plain = (xml: string) =>
  xml
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
const all = (text: string, what: RegExp) => [...text.matchAll(what)].map((found) => plain(found[1] ?? ''))

/** What one part of it gets by itself, or where it leads. */
function wayOut({ name, bytes }: Part, isKnown: (page: string) => boolean, deep: number): boolean {
  const kind = name.split('.').at(-1)!.toLowerCase(),
    strange = (text: string) => pagesIn(text).some((page) => !isKnown(page))
  if (isZip(bytes)) {
    if (deep >= DEEPEST) return true
    for (const part of partsOf(bytes)) if (wayOut(part, isKnown, deep + 1)) return true
    return false
  }
  if (deep && (runsWhenOpened(kind) || /vbaproject\.bin$|(?:^|\/)(?:connections\.xml|externallinks\/)/i.test(name)))
    return true
  if (kind === 'pdf') return strange(all(bytes.toString('latin1'), /\/URI\s*\(((?:[^()\\]|\\.)*)\)/g).join('\n'))
  if (kind === 'rels')
    return [...bytes.toString().matchAll(/<Relationship\b[^>]*>/g)].some(
      ([one]) =>
        /TargetMode\s*=\s*["']External/i.test(one) &&
        (!/Type\s*=\s*["'][^"']*\/hyperlink["']/i.test(one) ||
          strange(all(one, /\bTarget\s*=\s*["']([^"']*)/g).join('\n'))),
    )
  if (kind === 'xml') {
    const text = bytes.toString(),
      sums = all(text, /<(?:\w+:)?(?:f|definedName|formula1?|formula2)\b[^>]*>([^<]*)</g),
      fields = [...all(text, /<w:instrText\b[^>]*>([^<]*)</g), ...all(text, /\bw:instr\s*=\s*"([^"]*)/g)].join('')
    return (
      sums.some((sum) => FETCHES.test(sum) || PUT_TOGETHER.test(sum) || strange(sum)) ||
      FIELD_FETCHES.test(fields) ||
      strange(fields) ||
      strange(all(text, /\b(?:href|src)\s*=\s*"([^"]*)/g).join('\n'))
    )
  }
  // Whatever can be read as words: a table, a calendar, a text.
  if (bytes.subarray(0, 4_000).includes(0)) return false
  const text = bytes.toString()
  return (
    strange(text) ||
    FETCHES.test(text) ||
    PUT_TOGETHER.test(text) ||
    (kind === 'rtf' && /\\(?:object|fldinst[^}]*includepicture)/i.test(text))
  )
}

/** It leads to an address that nobody gave, or gets something from the internet by itself. One that can't be looked through isn't known to be fine either. */
export function leadsOut(kind: string, whole: Buffer, isKnown: (page: string) => boolean): boolean {
  try {
    return wayOut({ name: `it.${kind}`, bytes: whole }, isKnown, 0)
  } catch {
    return true
  }
}
