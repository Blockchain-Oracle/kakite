// What of theirs goes along when something is written for them, and what never leaves here: their saved texts, and a card's number. The AI only sees a name, and our own code puts the words in.
import { cardsIn, type Sees } from '@kakite/core/asking/seeing'
import { bareName as bare, type Body } from '@kakite/core/kept/thing'
import { isPerson } from '@kakite/core/memory/keeping'
import { isKin } from '@kakite/core/memory/who'
import { MOST_HOW } from '@kakite/core/ways'
import { rememberedFor, type Remembers } from '../memory.ts'
import { MOST_KNOWN, ofKinds } from '../things.ts'

/** What they saved, newest first. Two devices can each have saved another one under the same name. `tag` is what stands for it while it's written. */
export type Text = { name: string; words: string; tag: string }
export type Theirs = {
  words: { word: string; read: string[] }[]
  texts: Text[]
  voices: { name: string; how: string }[]
  /** How they like what's written for them. */ likes: string[]
}

const BRACKETS = /\[\[([^\]]*)\]\]/g
/** Double brackets that they typed or pasted themselves are only brackets. While it's written they're these. */
const THEIR_OWN = [
  ['[[', '⟦'],
  [']]', '⟧'],
] as const
const setAside = (words: string) => THEIR_OWN.reduce((now, [own, aside]) => now.replaceAll(own, aside), words)
const putBack = (words: string) => THEIR_OWN.reduce((now, [own, aside]) => now.replaceAll(aside, own), words)

/** One letter by itself gives nothing away, and is in every sentence. A door's code can be as short as two. */
const SHORTEST_TO_HIDE = 2
/** Shorter than this and without a number, only the very same letters count: "US" isn't in "Tell us". */
const SHORTEST_IN_ANY_CASE = 6
const TAG = /(\[\[[^\]]*\]\])/
const asLetters = (words: string) => words.replaceAll(/[\\^$.*+?()[\]{}|/]/g, String.raw`\$&`)
/** Between the parts of an address: spaces, lines and commas. */
const BETWEEN = /[\s,;.]+/
/** Signed or typed again, it's the same address with small letters, or on one line. */
const asFound = (words: string) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])${setAside(words)
      .trim()
      .split(/\s+/)
      .map(asLetters)
      .join(String.raw`\s+`)}(?![\\p{L}\\p{N}])`,
    words.trim().length >= SHORTEST_IN_ANY_CASE || /\d/.test(words) ? 'giu' : 'gu',
  )

/** What's in their saved texts never leaves here. Where one turns up in what's asked, its name goes in its place, and comes back the way it was. Written a little differently there, it joins `texts` under a name of its own. */
export function hider(texts: Text[]) {
  // The longest first: an address may have another saved text inside it.
  const all = texts
    .filter(({ words }) => words.trim().length >= SHORTEST_TO_HIDE)
    .toSorted((a, b) => b.words.length - a.words.length)
    .map((text) => ({ ...text, its: asFound(text.words) }))
  const tagOf = (found: string, { name, words, tag }: Text) => {
    if (found === words.trim()) return tag
    const same = texts.find((one) => one.words === found)
    if (same) return same.tag
    let i = 2
    while (tagged(`${name} ${i}`, texts)) i += 1
    texts.push({ name: `${name} ${i}`, words: found, tag: `${name} ${i}` })
    return `${name} ${i}`
  }
  // Never inside a name that's there already: every second part is one.
  return (words: string) =>
    all.reduce(
      (now, text) =>
        now.search(text.its) < 0
          ? now
          : now
              .split(TAG)
              .map((part, i) => (i % 2 ? part : part.replace(text.its, (found) => `[[${tagOf(found, text)}]]`)))
              .join(''),
      setAside(words),
    )
}

/** What's on their screen, as it goes out. An address often stands in several boxes or lines, and no part of it is the whole. So the pieces are read one after the other as well, and each part of it gets its name instead. */
export function hidden(sees: Sees, hide: (words: string) => string, texts: Text[]): Sees {
  const title = sees.title === undefined ? {} : { title: hide(sees.title) }
  if (!('pieces' in sees)) return { ...sees, ...title }
  const pieces = sees.pieces.map(({ words, now, ...piece }) => ({
    ...piece,
    words: hide(words),
    ...(now !== undefined && { now: hide(now) }),
  }))
  // Once what's written there, and once only what's in the boxes, because between those stand their names.
  for (const which of ['words', 'now'] as const) {
    const ones = pieces.filter((piece) => piece[which]?.trim())
    for (const { words, tag } of texts) {
      const parts = setAside(words).split(BETWEEN).filter(Boolean)
      if (parts.length < 2 || words.trim().length < SHORTEST_IN_ANY_CASE) continue
      const starts: number[] = []
      let all = ''
      for (const piece of ones) {
        starts.push(all.length)
        all += `${piece[which]!}\n`
      }
      for (const found of [
        ...all.matchAll(
          new RegExp(`(?<![\\p{L}\\p{N}])${parts.map(asLetters).join(BETWEEN.source)}(?![\\p{L}\\p{N}])`, 'giu'),
        ),
      ].toReversed()) {
        const from = found.index,
          to = from + found[0].length,
          over = ones
            .map((piece, i) => ({ piece, at: starts[i]! }))
            .filter(({ piece, at }) => at < to && at + piece[which]!.length > from)
        // In one piece it's found anyway, and comes back the way it was.
        if (over.length > 1)
          for (const { piece, at } of over) {
            const now = piece[which]!
            piece[which] = `${now.slice(0, Math.max(0, from - at))}[[${tag}]]${now.slice(to - at)}`
          }
      }
    }
  }
  return { ...sees, ...title, pieces }
}

/** The saved texts that go in here, by their bare tags. */
export const namesIn = (words: string) => [...words.matchAll(BRACKETS)].map(([, name = '']) => bare(name))
export const tagged = (name: string, texts: Text[]) => texts.find(({ tag }) => bare(tag) === bare(name))
/** Where they go in, by our own hand, letter by letter. */
export const fill = (words: string, texts: Text[]) =>
  putBack(words.trim().replaceAll(BRACKETS, (_, name: string) => tagged(name, texts)?.words ?? name))

/** The same care for a job: the brain only gets the names of their texts, and our own code puts them in where it goes out. */
export async function textsOf(person: string, memory?: Promise<Remembers>) {
  const { words, texts } = await theirWords(person, '', memory)
  return {
    words,
    names: texts.map(({ tag }) => tag),
    hide: hider([...texts]),
    hideIn: (sees: Sees) => hidden(sees, hider([...texts]), [...texts]),
    fill: (text: string) => (namesIn(text).length ? fill(text, texts) : text),
  }
}

/** A card's number is hidden like a text of theirs: it never goes to OpenAI, and a letter that has it still has it afterwards. */
export const cardTexts = (words: string): Text[] =>
  cardsIn(words).map((card, i) => ({ name: 'card number', words: card, tag: `card number ${i + 1}` }))
/** Somebody else's words were there, and could have asked for a saved text. So one only comes out if they signed for it themselves, or if it was there already. */
export function mayComeOut(signed: string, there: string) {
  const isThere = new Set(namesIn(there)),
    said = new Set(bare(signed).split(' '))
  // All of its name, in any order: "I'm at work" doesn't ask for "work address", and "his address" doesn't ask for "my address".
  return (tag: string) =>
    isThere.has(bare(tag)) ||
    bare(tag)
      .split(' ')
      .every((word) => said.has(word))
}

/** The same words under the same name are one text. */
function savedTexts(all: { name: string; words: string }[]): Text[] {
  const apart = all.filter(
    ({ name, words }, i) => all.findIndex((one) => bare(one.name) === bare(name) && one.words === words) === i,
  )
  return apart.map((text, i) => {
    const before = apart.slice(0, i).filter(({ name }) => bare(name) === bare(text.name)).length
    return { ...text, tag: before ? `${text.name} ${before + 1}` : text.name }
  })
}

export async function theirWords(person: string, said = '', memory?: Promise<Remembers>): Promise<Theirs> {
  // Every single text, because each of them has to be found and hidden.
  const [some, texts, has] = await Promise.all([
      ofKinds(person, ['word', 'voice'], MOST_KNOWN),
      ofKinds(person, ['text']),
      memory ?? rememberedFor(person, said),
    ]),
    all = [...some, ...texts]
  // The names of their people help to read what was signed. Somebody they closed isn't named to anybody, unless they do it themselves.
  const called = has.available
    .filter(isPerson)
    .flatMap(({ words, body }) => [...(isKin(words) ? [] : [words]), ...(body.name ? [body.name] : [])])
    .slice(0, MOST_KNOWN)
  const of = <K extends 'word' | 'text' | 'voice'>(kind: K) =>
    all.filter((one) => one.kind === kind).map(({ words, body }) => ({ words, body: body as Body<K> }))
  return {
    words: [
      ...of('word').map(({ words, body }) => ({ word: words, read: body.read ?? [] })),
      ...called
        .filter((name, i) => called.indexOf(name) === i && !of('word').some(({ words }) => bare(words) === bare(name)))
        .map((word) => ({ word, read: [] })),
    ],
    texts: savedTexts(of('text').map(({ words, body }) => ({ name: body.name, words }))),
    voices: of('voice').map(({ words, body }) => ({ name: body.name, how: words.slice(0, MOST_HOW) })),
    likes: [
      ...has.how.map(({ words }) => words),
      ...has.people.flatMap(({ words, body: { how }, isNearly }) => (how && !isNearly ? [`To ${words}: ${how}`] : [])),
    ],
  }
}
