// "Open my CV.", "Where’s the contract?", "Show me my latest screenshot." A file by its name, on their computer or among what Kakite made.
// A name alone doesn't say that it's a file. Then it's looked for, and when there's none of that name, the sentence goes on to whoever thinks.
import { z } from 'zod'
import { FILE_KINDS, FILE_PLACES, wordsThatCount, type FileKind, type FilePlace, type ToFind } from '../files/found.ts'
import type { Deed, Said } from './deed.ts'

const OPEN = '(open|open up|pull up|bring up|show me|get me|let me see|let me look at)',
  WHERE = '(where is|wheres|where are|where did i (put|save)|find|find me|look for|search for|search my files for)',
  ON_THIS = '(on|in) (my|this|the) (mac|computer|laptop|macbook|machine|files)',
  NEWEST = '(newest|latest|last|most recent)',
  KINDS: Partial<Record<FileKind, string>> = {
    any: '(file|files)',
    pdf: '(pdf|pdfs|pdf file)',
    document: '(document|doc|word document|word file|word doc)',
    picture: '(photo|picture|image|pic)',
    video: '(video|video file)',
    table: '(spreadsheet|excel sheet|excel file)',
    slides: '(presentation|slides|slide deck|powerpoint)',
    folder: 'folder',
  },
  /** Of these somebody means the newest one on their computer. Of a photo it could be one on their phone. */
  CAME: Partial<Record<FileKind, string>> = {
    screenshot: '(screenshot|screen shot)',
    pdf: KINDS.pdf!,
    document: KINDS.document!,
    table: KINDS.table!,
    slides: KINDS.slides!,
  },
  AT: Record<FilePlace, string> = {
    desktop: '(on|from) (my|the) desktop',
    documents: '(in|from) (my|the) documents [folder]',
    downloads: '(in|from) (my|the) downloads [folder]',
  },
  MY = '[(my|the|our)]'
type Wants = 'open' | 'where'
const WANTS = [
    [OPEN, 'open'],
    [WHERE, 'where'],
  ] as const satisfies [string, Wants][],
  kindsOf = (all: Partial<Record<FileKind, string>>) => Object.entries(all) as [FileKind, string][]
/** They said a word that only files have. */
const SURE: Said[] = WANTS.flatMap(([verb, wants]) => [
  ...kindsOf(KINDS).map(([kind, its]): Said => ({
    words: [`${verb} (my|the) ${its} (called|named) {name:words}`, `${verb} ${MY} {name:words} ${its} ${ON_THIS}`],
    with: { wants, kind, newest: false, isSure: true },
  })),
  { words: [`${verb} ${MY} {name:words} ${ON_THIS}`], with: { wants, kind: 'any', newest: false, isSure: true } },
  ...FILE_PLACES.map((place): Said => ({
    words: [`${verb} ${MY} {name:words} ${AT[place]}`],
    with: { wants, kind: 'any', newest: false, in: place, isSure: true },
  })),
  ...kindsOf(CAME).map(([kind, its]): Said => ({
    words: [`${verb} (my|the) ${NEWEST} ${its}`],
    with: { wants, kind, name: '', newest: true, isSure: true },
  })),
  {
    words: [
      `${verb} (my|the) ${NEWEST} download`,
      `${verb} (the ${NEWEST} (file|thing)|what) i [(just|last)] downloaded [last]`,
    ],
    with: { wants, kind: 'any', name: '', newest: true, in: 'downloads', isSure: true },
  },
])
/** Of these verbs the thing is nearly always one on a screen. "Show me my friends" can be anything. */
const OPENS = '(open|open up|pull up|bring up)',
  LOST = '(where is|wheres|where did i (put|save))',
  MAYBE: Said[] = [
    ...WANTS.flatMap(([verb, wants]) =>
      kindsOf(KINDS).map(([kind, its]): Said => ({
        words: [`${verb} (my|the) {name:words} ${its}`],
        with: { wants, kind, newest: false, isSure: false },
        noVerb: true,
      })),
    ),
    {
      words: [`${OPENS} (my|the|our) {name:words}`],
      with: { wants: 'open', kind: 'any', newest: false, isSure: false },
      noVerb: true,
    },
    {
      words: [`${LOST} (my|our) {name:words}`],
      with: { wants: 'where', kind: 'any', newest: false, isSure: false },
      noVerb: true,
    },
    // Somebody's: "Mom’s card". Or with what stands behind the dot.
    {
      words: [`${OPENS} {name:words}`],
      with: { wants: 'open', kind: 'any', newest: false, isSure: false, whose: true },
      noVerb: true,
    },
  ]

const KIND_WORDS =
  'files?|folders?|documents?|docs?|pdfs?|pictures?|photos?|images?|pics?|videos?|spreadsheets?|presentations?|slides|attachments?|letters?|e?mails?|messages?|links?'
/** What lies in front of them already, or nothing that has a name. */
const NO_NAME = new RegExp(
    String.raw`^(?:it|this|that|these|those|them|all|all of (?:it|them|these)|everything|something|one|(?:this|that|next|first|second|third|other|last|newest|latest|same) one|(?:${KIND_WORDS}|chat|conversation|window|tab|page|website|site|app|camera|microphone|settings|door|card|draft|others?))$`,
    'i',
  ),
  /** "The file from Tola" came from somebody, and "the contract PDF" has a rule of its own. */
  HAS_KIND = new RegExp(String.raw`^(?:${KIND_WORDS})\b|\b(?:${KIND_WORDS})$`, 'i'),
  /** Nobody calls a file that. They want something done, or to know something. */
  NOT_A_FILE =
    /\b(?:i|you|he|she|it|we|they|who|whom|what|whats|when|where|which|why|how|is|are|was|were|do|does|did|will|can|could|should|please|nearest|near|nearby|closest|best|cheapest|next to|way|phone|keys|glasses|wallet)\b/i,
  HAS_OWNER_OR_DOT = /\p{L}[’'](?:s\b|\s)|s[’'](?:\s|$)|\.[a-z0-9]{2,5}$/iu

export const FILES = {
  file: {
    by: 'kakite',
    byRule: true,
    isInOrder: true,
    says: 'Open {name}',
    tells: 'Open a file of theirs by its name, or say where it lies.',
    takes: z
      .strictObject({
        name: z.string().trim().max(80),
        kind: z.enum(FILE_KINDS),
        newest: z.boolean(),
        in: z.enum(FILE_PLACES).optional(),
        wants: z.enum(['open', 'where']),
        /** Otherwise it's only looked if there is one. */ isSure: z.boolean(),
        /** Nothing stood before it, so it has to say by itself that it's a thing of somebody's. */
        whose: z.literal(true).optional(),
      })
      .refine(
        ({ name, newest, isSure }) =>
          (newest || name !== '') &&
          !NO_NAME.test(name) &&
          (isSure || (!NOT_A_FILE.test(name) && !HAS_KIND.test(name))),
      )
      .refine(({ name, whose }) => !whose || HAS_OWNER_OR_DOT.test(name)),
    said: [...SURE, ...MAYBE],
  },
} as const satisfies Record<string, Deed>

/** "Open my bank" isn't "bank statement.pdf". With one word, and when they only ask where something is, it has to be called exactly that. */
export const toFindIn = ({
  name,
  kind,
  newest,
  in: place,
  wants,
  isSure,
}: z.infer<typeof FILES.file.takes>): ToFind => ({
  name,
  kind,
  newest,
  in: place,
  fits: isSure ? 'any' : wants === 'where' || wordsThatCount(name).length < 2 ? 'whole' : 'close',
})
