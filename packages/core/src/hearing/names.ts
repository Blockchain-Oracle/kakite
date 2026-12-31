// Names they gave come out right. Whoever hears writes the nearest word it knows, "lucky" for Lekki, and says that it isn't sure of it.
// So a word that isn't sure, and sounds like a name they gave, is that name. A word that's sure stays as it was: "lucky" is a word, too.
import { MAC } from './numbers.ts'

export type Piece = { words: string; /** From 0 to 1. */ sure: number }

/** Letters that are easily heard for each other are the same one here. */
const SOUNDS: [RegExp, string][] = [
  [/ph/g, 'f'],
  [/[bm]h/g, 'v'],
  [/[sc]h|tch/g, 's'],
  [/[gd]h|ck|q/g, 'k'],
  [/h/g, ''],
  [/x/g, 'ks'],
  [/c(?=[eiy])/g, 's'],
  [/[cg]/g, 'k'],
  [/[zj]/g, 's'],
  [/v|w/g, 'f'],
  [/d/g, 't'],
  [/b/g, 'p'],
  [/y/g, 'i'],
]
const sound = (word: string) => {
  const plain = word
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/[^a-z]/g, '')
  return SOUNDS.reduce((its, [from, to]) => its.replaceAll(from, to), plain).replaceAll(/(.)\1+/g, '$1')
}
/** Without the ones that carry no weight. "Folasade" and "velocity" are both f-l-s-t. */
const bones = (its: string) => its.replaceAll(/[aeiou]+/g, '')
/** How many times the mouth opens. "Like" once, "Lekki" twice. */
const beats = (its: string) => its.match(/[aeiou]+/g)?.length ?? 0

/** How many letters have to change to get from one to the other. */
function apart(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1)
    row = b
      .split('')
      .reduce<number[]>(
        (next, letter, j) => [
          ...next,
          Math.min(next[j]! + 1, row[j + 1]! + 1, row[j]! + (a[i - 1] === letter ? 0 : 1)),
        ],
        [i],
      )
  return row[b.length]!
}
/** 0 is the same sound. Nothing, when they're too far apart. */
function far(heard: string, name: string) {
  const [a, b] = [sound(heard), sound(name)],
    long = Math.max(a.length, b.length)
  if (!a || !b || Math.abs(a.length - b.length) > Math.ceil(long / 3)) return undefined
  const off = apart(a, b) / long,
    bone = bones(b)
  // With only two bones, a lot of ordinary words have the same ones. So all of it has to be near.
  const isSame =
    bones(a) === bone &&
    (bone.length > 2 || (bone.length === 2 && beats(a.replace(/e$/, '')) === beats(b) && off <= MAC.shortNameOff))
  return isSame ? off / 2 : off <= MAC.nameOff ? off : undefined
}

/** "Dr Okafor from Lagos Energy": each word of it that's a name by itself. */
const NOT_NAMES = new Set(
  'dr mr mrs ms miss sir madam doctor professor prof the and of for with from about at in on to a an my our your is it we'.split(
    ' ',
  ),
)
export const wordsOfNames = (names: readonly string[]) => [
  ...new Set(
    names
      .flatMap((name) => name.split(/[\s,;/]+/))
      .map((word) => word.replaceAll(/^[^\p{L}]+|[^\p{L}\p{N}]+$/gu, ''))
      .filter((word) => word.length > 2 && !NOT_NAMES.has(word.toLowerCase())),
  ),
]

const EDGES = /^([^\p{L}\p{N}]*)(.*?)((?:['’]s)?[^\p{L}\p{N}]*)$/u
/** `names` are single words by now. */
export function withNames(pieces: readonly Piece[], names: readonly string[]): string {
  // Each word with how sure it is. A piece can hold several, and can begin or end in the middle of the spaces.
  const all = pieces.flatMap(({ words, sure }) => (words.match(/\s+|\S+/g) ?? []).map((text) => ({ text, sure })))
  if (names.length) {
    const nearest = (heard: string) =>
      names
        .map((name) => ({ name, far: far(heard, name) }))
        .filter((one) => one.far !== undefined)
        .toSorted((a, b) => a.far! - b.far!)[0]
    all.forEach((one, i) => {
      if (!one.text.trim() || one.sure >= MAC.sureOfWord) return
      const [, before = '', its = '', after = ''] = EDGES.exec(one.text) ?? []
      if (names.includes(its) || /\d/.test(its)) return
      const next = all[i + 2],
        hit = nearest(its)
      // "Fola shade": it made two words of one name.
      const both = next && !after && its.length > 2 && next.sure < MAC.sureOfWord ? nearest(its + next.text) : undefined
      if (both && bones(sound(both.name)).length > 2 && both.far! < (hit?.far ?? Infinity)) {
        const end = EDGES.exec(next!.text)?.[3] ?? ''
        one.text = before + both.name + end
        all[i + 1]!.text = next!.text = ''
        return
      }
      if (hit && its.length > 2) one.text = before + hit.name + after
    })
  }
  return all.map(({ text }) => text).join('')
}
