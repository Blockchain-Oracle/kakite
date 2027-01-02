// "Open my CV." Which file on their computer is meant by a name somebody says, and what's asked when it could be two. Only names and dates are looked at, never what's in a file.
import { saidWhich } from '../kept/file.ts'
import { lastTime, sinceWhen } from '../when.ts'

export const FILE_KINDS = [
  'any',
  'pdf',
  'document',
  'picture',
  'screenshot',
  'video',
  'table',
  'slides',
  'folder',
] as const
export type FileKind = (typeof FILE_KINDS)[number]
export const FILE_PLACES = ['desktop', 'documents', 'downloads'] as const
export type FilePlace = (typeof FILE_PLACES)[number]
export type ToFind = {
  /** As they said it. Empty for "my latest download". */ name: string
  kind: FileKind
  /** Of all of them it's the last one. */ newest: boolean
  in?: FilePlace | undefined
  /** How much of its name has to be what they said. `any`: they said that it's a file, so all their words in it are enough. `close`: nobody said so, and with many of them it's something else. `whole`: only one that's called that. */
  fits: 'any' | 'close' | 'whole'
}
/** `id`: only that computer knows where it lies. */
export type FoundFile = {
  id: string
  /** Without its kind. */ name: string
  /** What stands behind the dot, and nothing for a folder. */ kind: string
  /** The folder it lies in, as people call it. */ folder: string
  /** And the one that lies in. */ inside?: string
  /** When something happened to it last. */ at: string
  /** It isn't any more how Kakite gave it to them. */ isChanged?: true
  /** It's this one of the files Kakite made or brought. */ ours?: string
}
/** `isShut`: they haven't let Kakite look on their desktop, in their documents or in their downloads. */
export type FilesHere = { files: FoundFile[]; isShut?: true }
/** Only a computer lets anybody look through the files on it. */
export type FindsFiles = {
  /** `asks`: this computer asks them first, this one time. */
  may: () => Promise<'yes' | 'asks'>
  look: (of: ToFind) => Promise<FilesHere>
  /** Its first page. It's opened for nobody by that. */
  looks: (id: string) => Promise<ArrayBuffer | null>
  /** `shown`: it could do something by itself, so they see where it lies and open it themselves. */
  open: (id: string) => Promise<Opens>
  /** Where it lies, in a window of its folder. */
  show: (id: string) => Promise<void>
  /** To the computer's own switches for that. */
  allow: () => void
}
export type Opens = 'opened' | 'shown' | 'gone'

/** With what stands behind the dot: "CV.pdf". */
export const isCalledFile = ({ name, kind }: Pick<FoundFile, 'name' | 'kind'>) => (kind ? `${name}.${kind}` : name)

/* ---------- by name ---------- */

const LITTLE = new Set(['a', 'an', 'the', 'my', 'of', 'for', 'from', 'about', 'with', 'and', 'to', 'in', 'on', 'by']),
  /** "photos" and "photo" */ SHORTEST_PLURAL = 4,
  /** "shopping list" is in "shoppinglist.txt". Of fewer letters that would be chance. */ ENOUGH_JOINED = 6
/** "Mom’s_card-final2.PNG" and "MomsCardFinal" are words too. */
export const wordsIn = (name: string) =>
  name
    .normalize('NFKD')
    .replaceAll(/[\p{M}’']/gu, '')
    .replaceAll(/(\p{Ll})(\p{Lu})|(\p{L})(\p{N})|(\p{N})(\p{L})/gu, '$1$3$5 $2$4$6')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
/** The ones that count: in "the contract with Sam" it's two. */
export const wordsThatCount = (name: string) => {
  const all = wordsIn(name),
    some = all.filter((word) => !LITTLE.has(word))
  return some.length ? some : all
}
const one = (word: string) => (word.length >= SHORTEST_PLURAL ? word.replace(/s$/, '') : word)
/** "shopping list" is "shoppinglist.txt" too. Only whole words next to each other, so "contract" isn't in "contractor". */
function isJoined(asked: string, all: readonly string[]) {
  if (asked.length < ENOUGH_JOINED) return false
  return all.some((_, from) => {
    let run = ''
    for (const part of all.slice(from)) {
      run += part
      if (run.length >= asked.length) return run === asked
    }
    return false
  })
}
function isInName(asked: readonly string[], name: string) {
  const all = wordsIn(name)
  return asked.every((word) => all.some((its) => one(its) === one(word))) || isJoined(asked.join(''), all)
}
/** What to ask an index for that only knows pieces of names: fewer letters find more, and then it's looked at properly. */
export const toLookFor = (name: string) => wordsThatCount(name).map(one)
/** What a second copy gets behind its name. */
const A_COPY = /(?:[ _-]*(?:\(\d{1,2}\)|copy(?: \d{1,2})?))+$/i
const asOne = (words: readonly string[]) => words.map(one).join(''),
  isWhole = (asked: readonly string[], { name, kind }: Pick<FoundFile, 'name' | 'kind'>) =>
    [name, name.replace(A_COPY, ''), `${name}.${kind}`].some((its) => asOne(wordsThatCount(its)) === asOne(asked))

/** `isWork`: it belongs to something they program, and lies there among thousands. */
export type Candidate = FoundFile & { isWork?: boolean }
const orAll = <T>(some: T[], all: T[]) => (some.length ? some : all)
/** So many lie beside each other. */
export const MOST_FILES_BESIDE = 3
/** The newest first. One that's called exactly that comes before all that only have it in their name. */
export function filesMeant(
  all: readonly Candidate[],
  { name, newest, fits }: Pick<ToFind, 'name' | 'newest' | 'fits'>,
): FoundFile[] {
  const asked = wordsThatCount(name),
    some = all.filter((file) => !asked.length || isInName(asked, isCalledFile(file))),
    whole = some.filter((file) => isWhole(asked, file)),
    named = fits === 'whole' ? whole : newest ? some : orAll(whole, some),
    theirs = orAll(
      named.filter(({ isWork }) => !isWork),
      named,
    )
      .toSorted((a, b) => b.at.localeCompare(a.at))
      .map(({ isWork: _, ...file }) => file)
  if (fits === 'close' && !whole.length && theirs.length > MOST_FILES_BESIDE) return []
  return newest ? theirs.slice(0, 1) : theirs
}

/* ---------- what's asked and said ---------- */

/** "My CV" is theirs, and "the contract" is just that. "Called contract" is how it's written. */
export function asTheySayIt(words: string, name: string) {
  const all = words.slice(0, Math.max(0, words.toLowerCase().indexOf(name.toLowerCase())))
  if (/\b(called|named)\s+\W*$/i.test(all)) return `“${name}”`
  const before = all.match(/\b(my|our|the|that)\s+(?:\w+\s+)?$/i)?.[1]?.toLowerCase()
  return before === undefined || before === 'that' ? name : `${before === 'the' ? 'the' : 'your'} ${name}`
}
/** `hasMoved`: it isn't where they opened it from any more. */
export const saysWhichFile = (called: string, hasMoved = false) => `Which one is ${called}${hasMoved ? ' now' : ''}?`
const sameIn = (all: readonly string[]) => new Set(all.map((its) => its.toLowerCase())).size < all.length
/** Two of the same name are told apart by where they lie, and others by their name. */
export function tellApart(files: readonly FoundFile[], now: Date) {
  const byFolder = sameIn(files.map(({ name }) => name)),
    isBoth = byFolder && sameIn(files.map(({ folder }) => folder))
  return files.map(({ name, folder, inside, at, isChanged }) =>
    byFolder
      ? {
          name: isBoth && inside ? `${folder} in ${inside}` : folder,
          when: isChanged ? `${lastTime(at, now).split(',')[0]}, you changed it` : lastTime(at, now),
        }
      : { name, when: `${folder}, ${sinceWhen(at, now)}` },
  )
}

const AT_HOME: Record<string, string> = { Desktop: 'on your desktop', Library: 'in your Library' }
/** "“CV.pdf” is in Downloads." */
export const saysWhere = (file: Pick<FoundFile, 'name' | 'kind' | 'folder' | 'inside'>) =>
  `“${isCalledFile(file)}” is ${AT_HOME[file.folder] ?? `in ${file.folder}${file.inside ? `, in ${file.inside}` : ''}`}.`
const KIND_SAYS: Record<FileKind, string> = {
    any: 'file',
    pdf: 'PDF',
    document: 'document',
    picture: 'picture',
    screenshot: 'screenshot',
    video: 'video',
    table: 'spreadsheet',
    slides: 'presentation',
    folder: 'folder',
  },
  PLACE_SAYS: Record<FilePlace, string> = {
    desktop: 'on your desktop',
    documents: 'in your documents',
    downloads: 'in your downloads',
  }
/** They said that it's a file, so they're told when there's none. */
export const saysNoFile = ({ name, kind, in: place }: Pick<ToFind, 'name' | 'kind' | 'in'>) =>
  `There’s no ${KIND_SAYS[kind]}${name ? ` called “${name}”` : ''} ${place ? PLACE_SAYS[place] : 'on this computer'}.`
const LOOKS_IN = Object.values(PLACE_SAYS)
  .join(', ')
  .replace(/, (?=[^,]*$)/, ' and ')
export const ASKS_ONCE = `Your computer asks if I can look ${LOOKS_IN}. It asks only this once.`,
  CANT_LOOK = `I can’t look ${LOOKS_IN.replace(' and ', ' or ')} yet.`

/* ---------- which one ---------- */

const ABOUT =
    /^(?:(?:open|show me|take|its|it is) )?(?:(?:the|my) )?(?:(?:one|file) )?(?:(?:on|in|from|called) )?(?:(?:the|my) )?/,
  NEWER = new Set(['newest', 'new', 'newer', 'latest', 'last']),
  OLDER = new Set(['oldest', 'old', 'older'])
/** "The second one", "the one on my desktop", "the old one", "the final one". */
export function fileAbout(said: string, files: readonly FoundFile[]): FoundFile | undefined {
  const asked = wordsIn(said)
      .join(' ')
      .replace(ABOUT, '')
      .replace(/ (?:one|folder|file)$/, ''),
    // "The last one" is the newest, and not the one at the end.
    at = NEWER.has(asked) ? 1 : OLDER.has(asked) ? files.length : saidWhich(said, files.length)
  if (at !== undefined) return files[at - 1]
  const words = asked.split(' ').filter(Boolean),
    found = files.filter(({ name, folder }) => words.length && isInName(words, `${name} ${folder}`))
  return found.length === 1 ? found[0] : undefined
}
