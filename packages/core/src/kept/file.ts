// A file Kakite made: a budget, a letter, a poster. What it is, for a list and for its page. Its bytes only ever come from our server, and only to the one it belongs to.
import { NUMBERS } from '../number-words.ts'
import { z } from 'zod'

const A_MILLION = 1_000_000
export const MOST_FILE_BYTES = 20 * A_MILLION
/** Everything one person can keep here. */
export const MOST_FILES_BYTES = 300 * A_MILLION
/** Made at the same time from one wish: three to pick from, or one for each aunt. */
export const MOST_FILES_AT_ONCE = 10
/** What it starts from: files that were made before, and pictures they gave. */
export const MOST_GIVEN = 6
/** The step of a version that they made themselves, in the file's own app. */
export const BY_THEM = 'by them'
export const LONGEST_FILE_NAME = 80

export type MadeFile = {
  id: string
  /** This change's place in its owner's own count, like a note's. */
  n: number
  /** Without its kind: "January’s money". */
  name: string
  /** What stands behind the dot. Whatever it is: there's no list of kinds. */
  kind: string
  size: number
  /** What they signed. */
  asked: string
  /** What they didn't say, so it stands open in there: "the time". */
  open: string[]
  /** What it was made in: the job, and the step of it. Those of one step belong together. */
  job: string
  step: string
  /** From one, among those they can pick from. Nothing when there's nothing to pick. */
  number?: number
  picked?: boolean
  /** The one it took the place of. */
  before?: string
  /** How big its picture is. Nothing when it has none. */
  picture?: { wide: number; high: number }
  /** There's a version to print beside it. */
  prints?: boolean
  /** How many pages it has, when somebody has looked. */
  pages?: number
  /** It wasn't made here: it was attached to something in this app of theirs. */
  outOf?: string
  /** It's only here for what they asked, and goes away by itself then. */
  until?: string
  madeAt: string
  gone?: boolean
}

const id = z.uuid()
export const ToFiles = z.discriminatedUnion('do', [
  /** Of several. The others stay where they are, and don't stand in the list any more. */
  z.strictObject({ do: z.literal('pick'), id }),
  /** Thrown away, with everything that belongs to it: the ones before it, and those they could have picked. */
  z.strictObject({ do: z.literal('drop'), id }),
  /** Only this version goes. The one before it is there again. */
  z.strictObject({ do: z.literal('as before'), id }),
  /** It came out of an app, and stays in Library from now on. */
  z.strictObject({ do: z.literal('keep'), id }),
  /** With everything that went at the same moment. */
  z.strictObject({ do: z.literal('bring back'), id }),
])
export type ToFiles = z.infer<typeof ToFiles>

/** `whole`: the file. `picture`: how its first page looks. `print`: the same, ready for a printer. */
export const PARTS_OF_A_FILE = ['whole', 'picture', 'print'] as const
export type PartOfAFile = (typeof PARTS_OF_A_FILE)[number]
export const addressOf = (file: string, part: PartOfAFile = 'whole') =>
  `/api/files/${file}${part === 'whole' ? '' : `?part=${part}`}`

/** Letters that can't be seen turn a name round, or hide what kind it is. */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu,
  NOT_IN_A_NAME = /[/\\:*?"<>|]/g
export const cleanName = (name: string) =>
  [
    ...name
      .normalize('NFC')
      .replaceAll(HIDDEN, '')
      .replaceAll(NOT_IN_A_NAME, ' ')
      .replaceAll(/\s+/g, ' ')
      .replace(/^[. ]+/, ''),
  ]
    .slice(0, LONGEST_FILE_NAME)
    .join('')
    .trim() || 'Kakite'
export const A_KIND = /^[a-z0-9]{1,8}$/
export const fileNameOf = ({ name, kind }: Pick<MadeFile, 'name' | 'kind'>) => `${cleanName(name)}.${kind}`

/** What a device has to know to share or print one. Any other kind is just a file, and that's fine. */
const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword',
  xls: 'application/vnd.ms-excel',
  ppt: 'application/vnd.ms-powerpoint',
  odt: 'application/vnd.oasis.opendocument.text',
  csv: 'text/csv',
  txt: 'text/plain',
  md: 'text/markdown',
  rtf: 'application/rtf',
  ics: 'text/calendar',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  zip: 'application/zip',
}
export const typeOf = (kind: string) => TYPES[kind] ?? 'application/octet-stream'
/** For a line under its name. Any other kind goes by its own letters. */
const CALLED: Record<string, string> = {
  docx: 'A Word document',
  xlsx: 'An Excel sheet',
  pptx: 'Slides',
  pdf: 'A PDF',
  csv: 'A table',
  txt: 'A text',
  md: 'A text',
  ics: 'For your calendar',
  zip: 'A zip with files in it',
  // Not every browser can show these, so nothing else here counts them as one.
  ...Object.fromEntries(['heic', 'heif', 'avif', 'tif', 'tiff', 'bmp', 'svg'].map((kind) => [kind, 'A picture'])),
}
export const whatIs = (kind: string) => CALLED[kind] ?? (isPicture(kind) ? 'A picture' : `A ${kind.toUpperCase()} file`)
/** Every browser shows it. */
export const isPicture = (kind: string) => typeOf(kind).startsWith('image/')
/** To whoever gets it, it's one. */
export const isAnyPicture = (kind: string) => whatIs(kind) === 'A picture'

/** These do something when they're opened, and some have it hidden inside. This list only ever makes it more careful: they're shown in their folder instead of opened, and none is made after reading what others wrote. */
const RUNS = new Set([
  'app',
  'exe',
  'com',
  'msi',
  'bat',
  'cmd',
  'ps1',
  'vbs',
  'vbe',
  'js',
  'jse',
  'wsf',
  'wsh',
  'hta',
  'scr',
  'cpl',
  'reg',
  'lnk',
  'url',
  'jar',
  'sh',
  'bash',
  'zsh',
  'csh',
  'command',
  'tool',
  'pkg',
  'dmg',
  'iso',
  'deb',
  'rpm',
  'apk',
  'ipa',
  'scpt',
  'applescript',
  'workflow',
  'action',
  'shortcut',
  'terminal',
  'webloc',
  'inetloc',
  'fileloc',
  'py',
  'pyw',
  'rb',
  'pl',
  'php',
  'docm',
  'dotm',
  'xlsm',
  'xltm',
  'xlam',
  'xls',
  'xlsb',
  'xla',
  'xlm',
  'slk',
  'iqy',
  'pptm',
  'potm',
  'ppsm',
  'ppam',
  'html',
  'htm',
  'xhtml',
  'mht',
  'mhtml',
  'mpkg',
  'ftploc',
  'svg',
  'mobileconfig',
  'plist',
  'desktop',
])
export const runsWhenOpened = (kind: string) => RUNS.has(kind)

/** What stands in the list: the newest of each, and of those to pick from the first one until they've picked. */
export function shownOf(all: MadeFile[]) {
  const there = all.filter(({ gone, until }) => !gone && !until),
    replaced = new Set(there.map(({ before }) => before)),
    hasPick = new Set(there.filter(({ picked }) => picked).map(({ job, step }) => `${job} ${step}`))
  return there.filter(
    ({ id: its, number, picked, job, step }) =>
      !replaced.has(its) && (number === undefined || (hasPick.has(`${job} ${step}`) ? picked : number === 1)),
  )
}
/** All that they can pick from, when this is one of them. */
export const choicesOf = (file: MadeFile, all: MadeFile[]) =>
  file.number === undefined
    ? []
    : all
        .filter(
          ({ job, step, gone, number }) => !gone && number !== undefined && job === file.job && step === file.step,
        )
        .toSorted((a, b) => a.number! - b.number!)
/** It can go on paper as it is, or there's a version for that beside it. */
export const canPrint = ({ kind, prints }: Pick<MadeFile, 'kind' | 'prints'>) =>
  Boolean(prints) || kind === 'pdf' || isPicture(kind)
/** This one and everything that belongs to it: the versions before it, and what else there was to pick. */
export function wholeOf(file: MadeFile, all: MadeFile[]): MadeFile[] {
  const found = new Map<string, MadeFile>(),
    look = (one: MadeFile | undefined) => {
      if (!one || found.has(one.id)) return
      found.set(one.id, one)
      for (const other of choicesOf(one, all)) look(other)
      look(all.find(({ id: its }) => its === one.before))
    }
  look(file)
  return [...found.values()]
}

export const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const WHICH =
  /^(?:(?:ok|okay|yes|please|i (?:want|like|take|pick|choose|will take)|ill take|take|pick|use|choose|its|it is) )*(?:the )?(?:number )?(\p{L}+|\d+)(?: one)?(?: please)?$/u
/** "The second one", said while they stand beside each other. Only these exact words: anything longer may mean something else, and the clever part reads that. */
export function saidWhich(said: string, of: number): number | undefined {
  const word = WHICH.exec(
    said
      .toLowerCase()
      .replaceAll(/[’']/g, '')
      .replaceAll(/[^\p{L}\p{N} ]/gu, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim(),
  )?.[1]
  if (!word) return undefined
  const at =
    word === 'last' ? of : /^\d+$/.test(word) ? Number(word) : 1 + Math.max(NUMBERS.indexOf(word), PLACES.indexOf(word))
  return at >= 1 && at <= of ? at : undefined
}
