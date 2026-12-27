// What was read, while it's being tidied, checked and put somewhere. Each sentence has its own,
// so the next one can be signed while this one is still being checked.
import { type ActorRefFrom, type SnapshotFrom, assign, fromCallback, fromPromise, setup } from 'xstate'
import { isLevel } from '../constants/writing'
import { type GoesOn, think, type Thinking } from '../agent/api'
import type { Doing } from '../agent/contract'
import { findOut } from '../doing/api'
import type { Found, Plan } from '../doing/contract'
import type { Front } from '../front/contract'
import type { Line } from '../memory/contract'
import type { AppShown, MindRequest } from '../mind/contract'
import { type Mine, NOTHING_YET } from '../mine/contract'
import type { Written } from '../mine/languages'
import { type FoundShortcut, shortcutIn } from '../mine/shortcuts'
import { hintOf, namesToSend, putRight } from '../mine/words'
import { CHECK, type Filmed, readRecording, tidy, translate } from './api'
import { type Comparison, compareReadings } from './compare'
import type { Tidied, TidyRequest, TranslateRequest, Words } from './contract'
import { type Piece, markFacts, markText } from './marks'
import type { Read } from './turn'

type Came = Extract<Thinking, { thought: unknown }>

/** The app their words went into, on a Mac. */
export type Into = { name: string; bundleId?: string }

/** A day, a number or a name out of the memory. */
export type Recalled = { fact: string; from: Line }

/** What was translated, and what came of it. */
type Translated = { of: string; to: Written; text: string }

type Context = {
  read: Read
  base?: string
  /** What's in front of them: the message this is an answer to, or a question about. */
  front?: Front
  /** Their words, short cuts and ways to write, as they were when they signed this. */
  mine: Mine
  /** Names that stood on their screen, to spell by. */
  onScreen?: readonly string[]
  /** The shortcuts on their Mac that may be asked for, by name. */
  canRun?: readonly string[]
  remembers?: boolean
  /** What they asked just before and were told. */
  earlier?: MindRequest['earlier']
  /** The reading in use, as it came. The second one takes its place if the person picks it. */
  reading: Words
  /** The same, with the names put right that they corrected before. */
  raw: string
  /** As it's written in each way that was asked for: one of ours, or the id of one of theirs. */
  versions: Record<string, Tidied>
  /** An answer to what's in front of them says more than the reading does, so other ways of writing start from it. */
  drafted?: string
  /** What's in that answer that they didn't sign, but that stands in front of them. */
  borrowed: readonly string[]
  /** What came out of the memory, with the line it's from. */
  recalled: readonly Recalled[]
  /** The lines an answer rests on. */
  toldBy: readonly Line[]
  /** They asked about something from before, and nothing kept says so. */
  isUnknown: boolean
  /** Their own calendar or mail would know, but it's off or didn't answer. */
  missing?: Came['missing']
  /** What it's doing right now, once that's more than thinking. */
  doing?: Doing
  /** The apps of theirs the answer was found in. */
  looked: readonly AppShown[]
  /** It takes this app, and they haven't connected it. */
  connects?: AppShown
  /** It ran out of time, or couldn't get it right. */
  isUnfinished: boolean
  /** The last thing that was worked out, so it's never asked twice. */
  thoughtOut?: string
  /** One thing had to be asked first, and what they picked. */
  asks?: { question: string; choices: string[]; looked?: readonly AppShown[]; goesOn?: GoesOn }
  told?: { asked: string; answer: string }
  /** From where it was when it had to ask. */
  goesOn?: GoesOn
  couldNotPolish?: boolean
  /** Its text has their names put right too, so a known misreading never counts as a difference. */
  second?: Words
  comparison?: Comparison
  /** One of ours, or the id of a way of their own. */
  shown: string
  /** A short cut they signed. On its own it's opened already; in a sentence it's offered. */
  shortcut?: FoundShortcut
  /** The language it's written in. English stays beside it. */
  to: Written
  translated?: Translated
  /** What they asked to have done, once it's worked out. They can change any part of it. */
  plan?: Plan
  /** What else they asked for in the same breath. */
  more: Plan[]
  /** The answer to a question, as far as it's come. */
  answer?: Found
  /** They pressed "Do this for me", so it's worked out even if it read like a message. */
  wantsDone: boolean
  /** They pressed "Send it": these words, just as they stand. */
  sends?: string
  /** They pressed "Write it instead". */
  isWords: boolean
  /** It has been done or changed, so a second reading may no longer replace it by itself. */
  isUsed: boolean
  /** What was done, to keep beside the words. */
  did?: string
  into?: Into
  /** What the person typed. From then on nothing changes it but them. */
  edited?: string
}

type Event =
  | { type: 'show'; which: string }
  | { type: 'write-in'; to: Written }
  | { type: 'translate-again' }
  /** The short cut they named in a sentence is put in its place. */
  | { type: 'open-shortcut' }
  | { type: 'edit'; text: string }
  /** Back from what they typed to what was signed. */
  | { type: 'revert' }
  | { type: 'do-it' }
  /** Everything on the sheet goes to whoever they're answering. */
  | { type: 'send-it'; words: string }
  | { type: 'write-instead' }
  | { type: 'change-plan'; plan: Plan; /** Which of them, when there's more than one. */ at?: number }
  | { type: 'doing'; doing: Doing }
  | { type: 'thought'; came: Came; /** The way it was asked to be written, which they may have changed since. */ shown: string }
  | { type: 'thought-all' }
  | { type: 'no-thought' }
  | { type: 'answer'; answer: string }
  | { type: 'done'; did: string }
  | { type: 'found'; part: Found }
  | { type: 'found-all' }
  | { type: 'not-found' }
  | { type: 'look-again' }
  /** Now there's somewhere to look, the same thing is asked once more. */
  | { type: 'ask-again' }
  /** It isn't something they kept, so the web is asked after all. */
  | { type: 'look-on-the-web' }
  | { type: 'pick-second' }
  | { type: 'keep-first' }
  | { type: 'check-again' }
  | { type: 'put'; how: 'landed' | 'copied'; into?: Into }
  | { type: 'undo' }

type Input = {
  read: Read
  base?: string
  front?: Front
  level: string
  to?: Written
  mine?: Mine
  onScreen?: readonly string[]
  canRun?: readonly string[]
  /** It's an answer to somebody, so it's never something to do. */
  isWords?: boolean
  /** They ended it with the key that does things. */
  wantsDone?: boolean
  /** What it remembers may be used. */
  remembers?: boolean
  sends?: string
  earlier?: MindRequest['earlier']
}

/** Everything that follows from one reading, the first or the one they picked. */
function startFrom(reading: Words, mine: Mine) {
  const raw = putRight(reading.text.trim(), mine.words)
  const shortcut = shortcutIn(raw, mine.shortcuts)
  return { reading, raw, shortcut, edited: shortcut && !shortcut.phrase ? shortcut.shortcut.writes : undefined }
}

/** Theirs if they still have it, or one of ours. */
const levelOf = (shown: string, { ways }: Mine) => (isLevel(shown) || ways.some(({ id }) => id === shown) ? shown : 'tidy')
/** Until they go back to what was read, there's nothing in it to work on. */
const isOpened = ({ shortcut, edited }: Context) => shortcut !== undefined && shortcut.phrase === undefined && edited !== undefined

const SETTLES_MS = 450
/** The English is about to change by itself. */
const isStillWriting = (context: Context) => context.edited === undefined && context.shown !== 'raw' && !context.versions[context.shown] && (wantOf(context) !== context.thoughtOut || needsAnotherWay(context))
/** Something to do isn't written anywhere, so it isn't translated either. */
const wantsTranslating = (context: Context) => {
  const { to, translated, plan, isWords } = context
  // Neither is a short cut: an address stays as they typed it, and here.
  if (to === 'en' || isOpened(context) || (plan && plan.kind !== 'none' && !isWords)) return false
  return translated?.of !== englishOf(context) || translated.to !== to
}

/** It's written, but not in the way they want to see it. */
const needsAnotherWay = (context: Context) =>
  context.shown !== 'raw' && !context.versions[context.shown] && !context.couldNotPolish && Object.keys(context.versions).length > 0 && !isOpened(context)

/** What there is to work out: nothing, whatever it turns out to be, or the one thing they pressed for. */
function wantOf(context: Context): string | undefined {
  const { wantsDone, isWords, shown, versions, told, sends } = context
  if (sends !== undefined) return `send ${told?.answer ?? ''}\n${sends}`
  if (isOpened(context)) return undefined
  if (wantsDone) return `do ${told?.answer ?? ''}`
  if (isWords) return shown === 'raw' || Object.keys(versions).length > 0 ? context.thoughtOut : 'write'
  return shown === 'raw' ? undefined : `any ${told?.answer ?? ''}`
}

const levelFor = ({ mine: { ways } }: Context, shown: string): MindRequest['level'] => {
  const own = ways.find(({ id }) => id === shown)
  return own ? { how: own.how } : shown === 'polished' ? 'polished' : 'tidy'
}

/** What an answer changes. Words and something to do may both come for the same sentence. */
function takeIn(context: Context, { thought, known, missing }: Came, shown: string): Partial<Context> {
  const lineOf = (id: string) => known.find((line) => line.id === id)
  switch (thought.kind) {
    case 'write': {
      const { text, changed, check, borrowed } = thought
      const recalled = (thought.recalled ?? []).flatMap(({ fact, line }) => {
        const from = lineOf(line)
        return from ? [{ fact, from }] : []
      })
      return { versions: { ...context.versions, [shown]: { text, changed, check } }, borrowed, recalled, drafted: context.front || recalled.length > 0 ? text : undefined }
    }
    case 'do': {
      const [plan, ...more] = thought.things
      // What an answer in a form was taken from, to show beside it.
      const lines = thought.things.flatMap((thing) => (thing.kind === 'fill' ? thing.boxes.flatMap(({ recalled }) => (recalled ? (lineOf(recalled) ?? []) : [])) : []))
      return { plan, more, toldBy: lines }
    }
    case 'find':
      return { plan: thought }
    case 'tell':
      return { plan: { kind: 'find', question: thought.question }, answer: { text: thought.text, sources: [] }, toldBy: (thought.from ?? []).flatMap((id) => lineOf(id) ?? []), looked: thought.looked ?? [] }
    case 'unknown':
      return { plan: { kind: 'find', question: thought.question }, answer: { text: '', sources: [] }, isUnknown: true }
    case 'ask':
      return { asks: { question: thought.question, choices: thought.choices, looked: thought.looked, goesOn: thought.paused && { paused: thought.paused, known, missing } } }
    case 'connect':
      return { connects: thought.app }
    case 'unfinished':
      return { isUnfinished: true }
    case 'cannot':
      return { plan: { kind: 'none', why: 'cannot' } }
  }
}
/** Asked once more, from the start. */
const ASKED_AGAIN = { thoughtOut: undefined, plan: undefined, more: [], answer: undefined, toldBy: [], looked: [], isUnknown: false, missing: undefined, asks: undefined, goesOn: undefined, connects: undefined, isUnfinished: false, doing: undefined }
const NOTHING_FOUND = { ...ASKED_AGAIN, versions: {}, drafted: undefined, borrowed: [], recalled: [], told: undefined }

export const sentenceMachine = setup({
  types: { context: {} as Context, events: {} as Event, input: {} as Input },
  actors: {
    tidy: fromPromise<Tidied, TidyRequest & { base?: string }>(({ input, signal }) => tidy({ ...input, signal })),
    translate: fromPromise<Translated, TranslateRequest & { base?: string }>(async ({ input, signal }) => ({ of: input.text, to: input.to, text: await translate({ ...input, signal }) })),
    think: fromCallback<Event, Omit<MindRequest, 'now' | 'remembered'> & { base?: string; remembers: boolean; goesOn?: GoesOn; shown: string }>(({ input: { shown, ...input }, sendBack }) => {
      const stop = new AbortController()
      const run = async () => {
        for await (const next of think({ ...input, signal: stop.signal })) sendBack('doing' in next ? { type: 'doing', doing: next.doing } : { type: 'thought', came: next, shown })
        sendBack({ type: 'thought-all' })
      }
      run().catch(() => stop.signal.aborted || sendBack({ type: 'no-thought' }))
      return () => stop.abort()
    }),
    find: fromCallback<Event, { question: string; about?: string; base?: string }>(({ input, sendBack }) => {
      const stop = new AbortController()
      const run = async () => {
        for await (const part of findOut({ ...input, signal: stop.signal })) sendBack({ type: 'found', part })
        sendBack({ type: 'found-all' })
      }
      run().catch(() => stop.signal.aborted || sendBack({ type: 'not-found' }))
      return () => stop.abort()
    }),
    readAgain: fromPromise<Words, Filmed & { base?: string; hint?: string }>(({ input, signal }) =>
      readRecording({ ...input, ...CHECK, signal }),
    ),
  },
}).createMachine({
  id: 'sentence',
  type: 'parallel',
  context: ({ input: { level, mine = NOTHING_YET, to = 'en', ...input } }) => ({
    isWords: false,
    wantsDone: false,
    ...input,
    ...startFrom(input.read.words, mine),
    mine,
    to,
    versions: {},
    borrowed: [],
    recalled: [],
    toldBy: [],
    looked: [],
    isUnknown: false,
    isUnfinished: false,
    more: [],
    shown: levelOf(level, mine),
    isUsed: false,
  }),
  on: {
    show: { actions: assign({ shown: ({ context, event }) => levelOf(event.which, context.mine), couldNotPolish: false }) },
    'write-in': { actions: assign({ to: ({ event }) => event.to }) },
    'open-shortcut': {
      actions: assign(({ context }) => {
        const { shortcut, phrase } = context.shortcut ?? {}
        return shortcut && phrase ? { edited: englishOf(context).replace(phrase, () => shortcut.writes), shortcut: undefined } : {}
      }),
    },
    edit: { actions: assign({ edited: ({ event }) => event.text }) },
    revert: { actions: assign({ edited: undefined }) },
    'change-plan': {
      actions: assign(({ context: { more }, event: { plan, at = 0 } }) => (at === 0 ? { plan, isUsed: true } : { more: more.map((other, i) => (i === at - 1 ? plan : other)), isUsed: true })),
    },
    // Of several things, each says so when it's done.
    done: { actions: assign({ did: ({ context: { did, more }, event }) => (did && more.length > 0 && !did.includes(event.did) ? `${did}\n${event.did}` : event.did), isUsed: true }) },
  },
  states: {
    // One question: what did they mean? Words for someone, an answer, or something to do.
    thinking: {
      initial: 'idle',
      states: {
        // Someone who wants it as signed doesn't have it sent anywhere to be worked on.
        idle: { always: { guard: ({ context }) => ![undefined, context.thoughtOut].includes(wantOf(context)), target: 'waiting' } },
        waiting: {
          invoke: {
            src: 'think',
            input: ({ context }) => {
              const { raw, edited, front, wantsDone, isWords, told, goesOn, shown, base, earlier, canRun, remembers = false, sends } = context
              const must = sends !== undefined ? ('send' as const) : wantsDone ? ('do' as const) : isWords ? ('write' as const) : undefined
              // Shown as it was read, it's still tidied if they press for words.
              return { signed: sends ?? (wantsDone ? (edited ?? raw) : raw), front, level: levelFor(context, shown), shown: shown === 'raw' ? 'tidy' : shown, must, told, goesOn, earlier, names: namesOf(context), canRun: canRun?.length ? [...canRun] : undefined, remembers, base }
            },
          },
          on: {
            doing: { actions: assign({ doing: ({ event }) => event.doing }) },
            thought: { actions: assign(({ context, event }) => ({ missing: event.came.missing, goesOn: undefined, doing: undefined, ...takeIn(context, event.came, event.shown) })) },
            'thought-all': {
              target: 'idle',
              actions: assign(({ context }) => ({ thoughtOut: wantOf(context), plan: context.plan ?? { kind: 'none' as const, why: 'message' as const } })),
            },
            'no-thought': { target: 'failed', actions: assign({ thoughtOut: ({ context }) => wantOf(context), doing: undefined }) },
            // It was being worked out from the older words, so it would have been about something they no longer say.
            edit: { target: 'changed', actions: assign({ edited: ({ event }) => event.text, doing: undefined }) },
          },
        },
        /** They're typing. It's only worked out again if they ask. */
        changed: { on: { revert: { target: 'idle', actions: assign({ edited: undefined }) } } },
        failed: {},
      },
      on: {
        'do-it': { target: '.idle', actions: assign({ ...ASKED_AGAIN, wantsDone: true, isWords: false, sends: undefined }) },
        'send-it': { target: '.idle', actions: assign(({ event }) => ({ ...ASKED_AGAIN, told: undefined, wantsDone: true, isWords: false, sends: event.words })) },
        'ask-again': { target: '.idle', actions: assign(ASKED_AGAIN) },
        'write-instead': { target: '.idle', actions: assign({ isWords: true, wantsDone: false, sends: undefined, asks: undefined, connects: undefined, isUnfinished: false, doing: undefined }) },
        answer: {
          target: '.idle',
          actions: assign(({ context: { asks }, event }) => ({ told: asks && { asked: asks.question, answer: event.answer }, goesOn: asks?.goesOn, asks: undefined })),
        },
        'pick-second': {
          target: '.idle',
          actions: assign(({ context }) => ({ ...NOTHING_FOUND, ...startFrom(context.second ?? context.reading, context.mine), sends: undefined, did: undefined, isUsed: false })),
        },
      },
    },

    polishing: {
      initial: 'idle',
      states: {
        idle: { always: { guard: ({ context }) => needsAnotherWay(context), target: 'waiting' } },
        waiting: {
          invoke: {
            src: 'tidy',
            input: ({ context }) => ({ text: context.drafted ?? context.raw, level: levelFor(context, context.shown), names: namesOf(context), base: context.base }),
            onDone: { target: 'idle', actions: assign({ versions: ({ context, event }) => ({ ...context.versions, [context.shown]: event.output }) }) },
            onError: { target: 'idle', actions: assign({ shown: ({ context }) => Object.keys(context.versions)[0] ?? 'raw', couldNotPolish: true }) },
          },
        },
      },
      on: {
        'pick-second': '.idle',
        // Another way was asked for while this one was being written.
        show: { target: '.idle', actions: assign({ shown: ({ context, event }) => levelOf(event.which, context.mine), couldNotPolish: false }) },
      },
    },

    // Only when they write in another language. It waits until the English stands still.
    translating: {
      initial: 'idle',
      states: {
        idle: {
          always: { guard: ({ context }) => wantsTranslating(context), target: 'settling' },
        },
        settling: { after: { [SETTLES_MS]: [{ guard: ({ context }) => isStillWriting(context), target: 'settling', reenter: true }, { target: 'waiting' }] } },
        waiting: {
          invoke: {
            src: 'translate',
            input: ({ context }) => ({ text: englishOf(context), to: context.to, base: context.base }),
            onDone: { target: 'idle', actions: assign({ translated: ({ event }) => event.output }) },
            onError: 'failed',
          },
        },
        failed: { on: { 'translate-again': 'idle' } },
      },
      // A change while it's under way makes that translation the wrong one.
      on: { edit: { target: '.idle', actions: assign({ edited: ({ event }) => event.text }) }, 'write-in': { target: '.idle', actions: assign({ to: ({ event }) => event.to }) } },
    },

    // Looking something up changes nothing, so it starts by itself.
    finding: {
      initial: 'idle',
      states: {
        idle: { always: { guard: ({ context: { plan, answer } }) => plan?.kind === 'find' && !answer, target: 'waiting' } },
        waiting: {
          entry: assign({ answer: undefined }),
          invoke: {
            src: 'find',
            input: ({ context: { plan, front, base } }) => ({ question: plan?.kind === 'find' ? plan.question : '', about: front?.text, base }),
          },
          on: { found: { actions: assign({ answer: ({ event }) => event.part }) }, 'found-all': 'idle', 'not-found': 'failed' },
        },
        failed: { on: { 'look-again': 'waiting' } },
      },
      on: {
        'pick-second': { target: '.idle', actions: assign({ answer: undefined }) },
        'look-on-the-web': { target: '.waiting', actions: assign({ isUnknown: false, answer: undefined }) },
      },
    },

    checking: {
      initial: 'waiting',
      states: {
        waiting: {
          always: { guard: ({ context }) => context.read.source.kind === 'typed', target: 'settled' },
          invoke: {
            src: 'readAgain',
            input: ({ context: { read, mine, base } }) => ({ id: read.id, clip: read.clip, hint: hintOf(mine.words), base }),
            onDone: {
              target: 'comparing',
              actions: assign(({ context, event }) => {
                const second = { ...event.output, text: putRight(event.output.text.trim(), context.mine.words) }
                return { second, comparison: compareReadings(context.raw, second.text) }
              }),
            },
            onError: 'failed',
          },
        },
        comparing: {
          always: [{ guard: ({ context }) => Boolean(context.comparison?.same), target: 'agrees' }, { target: 'differs' }],
        },
        agrees: {},
        differs: { on: { 'pick-second': 'settled', 'keep-first': 'settled' } },
        settled: {},
        failed: { on: { 'check-again': 'waiting' } },
      },
    },

    placing: {
      initial: 'open',
      states: {
        open: {
          on: {
            put: [
              { guard: ({ event }) => event.how === 'landed', target: 'landed', actions: assign({ into: ({ event }) => event.into }) },
              { target: 'copied' },
            ],
          },
        },
        landed: { on: { undo: { target: 'open', actions: assign({ into: undefined }) } } },
        /** They took a copy. It's still here, so it can go somewhere as well. */
        copied: { on: { undo: 'open', put: { guard: ({ event }) => event.how === 'landed', target: 'landed', actions: assign({ into: ({ event }) => event.into }) } } },
      },
    },
  },
})

export type SentenceActor = ActorRefFrom<typeof sentenceMachine>
export type SentenceSnapshot = SnapshotFrom<typeof sentenceMachine>

function namesOf({ mine, onScreen }: Context) {
  const names = namesToSend(mine.words, onScreen)
  return names.length > 0 ? names : undefined
}

/** While it's being written another way, the one that's there stands in for it. */
const workedOn = ({ shown, versions }: Context) => (shown === 'raw' ? undefined : (versions[shown] ?? versions.tidy ?? Object.values(versions)[0]))
/** As it was before anyone typed in it. */
const untouched = (context: Context) => workedOn(context)?.text ?? context.raw
export const untouchedOf = ({ context }: SentenceSnapshot) => untouched(context)

function englishOf(context: Context) {
  return context.edited ?? untouched(context)
}
/** The English as it stands: typed by hand, tidied, or as it was read. */
export const textOf = ({ context }: SentenceSnapshot) => englishOf(context)

/** The same in their other language, once it's there and still says the same. */
export const translationOf = ({ context }: SentenceSnapshot) =>
  context.to !== 'en' && context.translated?.to === context.to && context.translated.of === englishOf(context) ? context.translated.text : undefined

/** The same text in pieces. Its facts stay marked until it's used, whatever both readings say. */
export function piecesOf(snapshot: SentenceSnapshot): Piece[] {
  const { edited, comparison } = snapshot.context
  const text = textOf(snapshot)
  if (edited !== undefined) return markFacts(text)
  // While the two readings disagree, only that is marked: it's the one thing to look at.
  if (snapshot.matches({ checking: 'differs' }) && comparison?.onlyInFirst.length) return markText(text, comparison.onlyInFirst)
  return markFacts(text, workedOn(snapshot.context)?.check)
}

const isChecked = (now: SentenceSnapshot) => !now.matches({ checking: 'waiting' })

/** The next sentence takes this one's place. If it's still being read a second time, that's finished first: a reading that doesn't match has to end up in "Needs you". */
export function letGo(actor?: SentenceActor) {
  if (!actor) return
  if (isChecked(actor.getSnapshot())) return void actor.stop()
  const following = actor.subscribe((now) => {
    if (!isChecked(now)) return
    following.unsubscribe()
    // Whoever keeps it hears of this last change before it goes.
    queueMicrotask(() => actor.stop())
  })
}

const isReady = (at: SentenceSnapshot) => !isStillWriting(at.context) && (!wantsTranslating(at.context) || at.matches({ translating: 'failed' }))
const READY_WITHIN_MS = 8_000
/** What goes where they're writing, once everything they asked for has been done to it. The English, if the rest doesn't come. */
export function outOf(actor: SentenceActor) {
  const now = () => actor.getSnapshot()
  const out = () => translationOf(now()) ?? textOf(now())
  if (isReady(now())) return Promise.resolve(out())
  return new Promise<string>((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      following.unsubscribe()
      resolve(out())
    }
    const timer = setTimeout(finish, READY_WITHIN_MS)
    const following = actor.subscribe((at) => {
      if (isReady(at)) finish()
    })
  })
}
