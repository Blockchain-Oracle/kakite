// One turn of signing, from the press to the words. Every state and way out is in
// context/product-fidelity/flows/sign-a-turn.md. No screen code in here: the page and the Mac app share it.
import { type ActorRefFrom, type SnapshotFrom, and, assign, emit, fromPromise, sendTo, setup } from 'xstate'
import { DEADLINE_MS, LINE_PATIENCE_MS, LONGEST_TURN_MS, SAYS_SLOW_AFTER_MS, UNDO_MS } from '../constants/signing'
import { CHECK, FIRST, type Filmed, readRecording, startReading } from './api'
import type { CameraTrouble } from './camera'
import { type Failure, SigningError, type Words, isFinal } from './contract'
import { type RigInput, type RigReport, type Source as Filmable, rig } from './rig'
import type { Help } from './watch'

export type Trouble = CameraTrouble | Failure | 'other-tab' | 'film-lost' | 'nothing-seen'

/** Someone signing now, or a passage from a video they already have. */
export type Source = Filmable | { kind: 'file' }

/** What a turn leaves behind. */
export type Read = {
  /** The clip's own name. Everything asked about it later uses this one. */
  id: string
  words: Words
  clip: Blob
  mirrored: boolean
  /** Typed words have no film and nothing to read a second time. */
  source: Source | { kind: 'typed' }
  from: 'live' | 'recording'
  /** When the words came, if the turn ended without a press: their hands went down, or time was up. */
  unaskedAt?: number
}

type Context = Omit<RigInput, 'source'> & {
  source: Source
  stream?: MediaStream
  mirrored: boolean
  /** Names and words of theirs that the second reading should know. */
  hint?: () => string | undefined
  isAsked?: boolean
  help?: Help
  /** Unset while the hand finder isn't running. */
  handsSeen?: boolean
  startedAt: number
  /** It ended without a press. */
  endedItself?: boolean
  /** Why this turn is being read from its recording. Unset while the live line is good. */
  fallback?: Failure
  /** Named once, when it's filmed, so that trying again is the same request and is paid once. */
  film?: Filmed
  words?: Words
  trouble?: Trouble
}

type Event =
  | { type: 'start'; source?: Filmable; takeOver?: boolean }
  /** A passage from a file, already cut out and agreed to. */
  | { type: 'read-file'; clip: Blob; mirrored?: boolean }
  | { type: 'stop' }
  | { type: 'cancel' }
  | { type: 'undo' }
  | { type: 'retry' }
  | { type: 'close' }
  | RigReport

const failureOf = (error: unknown): Failure => (error instanceof SigningError ? error.failure : 'unknown')
const FRESH = {
  stream: undefined,
  isAsked: undefined,
  help: undefined,
  handsSeen: undefined,
  startedAt: 0,
  endedItself: undefined,
  fallback: undefined,
  film: undefined,
  words: undefined,
  trouble: undefined,
} satisfies Partial<Context>

export const turnMachine = setup({
  types: {
    context: {} as Context,
    events: {} as Event,
    input: {} as Pick<Context, 'base' | 'onSight' | 'lend' | 'hint'>,
    emitted: {} as { type: 'read'; read: Read },
  },
  actors: {
    rig,
    readClip: fromPromise<Words, { film?: Filmed; hint?: string; base?: string }>(({ input: { film, hint, base }, signal }) => {
      if (!film) throw new SigningError('bad-video')
      // Both readers take about as long, so the check starts now, if it hasn't. The sentence asks for its answer later.
      startReading({ ...film, ...CHECK, hint, base, signal }).catch(() => {})
      return readRecording({ ...film, ...FIRST, base, signal })
    }),
  },
  actions: {
    begin: assign(({ context, event }) => ({
      ...FRESH,
      source: (event.type === 'start' && event.source) || context.source,
      takeOver: event.type === 'start' && event.takeOver,
    })),
    stopFilming: sendTo('rig', { type: 'stop' }),
    endItself: assign({ endedItself: true }),
    dropLine: sendTo('rig', { type: 'drop-line' }),
    keepClip: assign(({ event }) => (event.type === 'clip' && event.clip ? { film: { id: crypto.randomUUID(), clip: event.clip } } : {})),
    takeFile: assign(({ event }) =>
      event.type === 'read-file'
        ? {
            ...FRESH,
            source: { kind: 'file' },
            mirrored: event.mirrored ?? false,
            fallback: 'unknown',
            film: { id: crypto.randomUUID(), clip: event.clip },
          }
        : {},
    ),
    /** The second reader needs only the recording, so it doesn't wait for the first one's words. */
    startCheck: ({ context: { film, hint, base, handsSeen } }) => {
      if (film && handsSeen !== false) startReading({ ...film, ...CHECK, hint: hint?.(), base }).catch(() => {}) // Asked for again with the sentence.
    },
    loseLine: assign(({ event }) => (event.type === 'line-lost' ? { fallback: event.why } : {})),
    tellTrouble: assign(({ event }) => (event.type === 'trouble' ? { trouble: event.trouble } : {})),
  },
  guards: {
    hasClip: ({ context }) => context.film !== undefined,
    isLive: ({ context }) => context.fallback === undefined,
  },
}).createMachine({
  id: 'turn',
  context: ({ input }) => ({ ...FRESH, ...input, source: { kind: 'camera' }, mirrored: true }),
  initial: 'rest',
  states: {
    rest: { on: { start: 'working', 'read-file': { target: 'recording', actions: 'takeFile' } } },

    working: {
      entry: 'begin',
      invoke: {
        id: 'rig',
        src: 'rig',
        input: ({ context: { source, base, onSight, takeOver, lend } }) => ({
          source: source.kind === 'file' ? { kind: 'camera' } : source,
          base,
          onSight,
          takeOver,
          lend,
        }),
      },
      on: {
        // They went on to something else, so there's nothing to bring back.
        close: 'rest',
        trouble: { target: 'failed', actions: 'tellTrouble' },
        'line-lost': [
          // The recording would be refused too. Say so now, before anyone signs a whole sentence.
          {
            guard: ({ event }) => isFinal(event.why),
            target: 'failed',
            actions: assign({ trouble: ({ event }) => event.why }),
          },
          { actions: 'loseLine' },
        ],
        watching: { actions: assign({ handsSeen: ({ event }) => event.seen }) },
      },
      initial: 'camera',
      states: {
        camera: {
          on: {
            asking: { actions: assign({ isAsked: true }) },
            picture: {
              target: 'line',
              actions: assign(({ event }) => ({ stream: event.stream, mirrored: event.mirrored })),
            },
            stop: '#turn.rest',
            cancel: '#turn.rest',
          },
        },
        line: {
          on: {
            'sign-now': 'signing',
            stop: '#turn.rest',
            cancel: '#turn.rest',
            // Unplugged, or taken by another app, before a single sign.
            finished: { target: '#turn.failed', actions: assign({ trouble: 'camera-lost' }) },
          },
          after: {
            [LINE_PATIENCE_MS]: { target: 'signing', actions: [assign({ fallback: 'too-slow' }), 'dropLine'] },
          },
        },
        signing: {
          entry: assign({ startedAt: () => performance.now() }),
          on: {
            help: { actions: assign({ help: ({ event }) => event.help }) },
            stop: 'finishing',
            finished: { target: 'finishing', actions: 'endItself' },
            cancel: 'dropping',
          },
          after: { [LONGEST_TURN_MS]: { target: 'finishing', actions: 'endItself' } },
        },
        finishing: {
          entry: 'stopFilming',
          on: {
            clip: [
              { guard: ({ event }) => event.clip !== undefined, actions: ['keepClip', 'startCheck'] },
              { target: '#turn.failed', actions: assign({ trouble: 'nothing-seen' }) },
            ],
            words: { actions: assign({ words: ({ event }) => event.words }) },
            cancel: 'dropping',
          },
          always: [
            { guard: ({ context }) => Boolean(context.film && context.fallback), target: '#turn.recording' },
            { guard: ({ context }) => Boolean(context.film && context.words), target: '#turn.settling' },
          ],
          after: {
            [DEADLINE_MS.finalWords]: [
              { guard: and(['isLive', 'hasClip']), target: 'late' },
              { guard: 'isLive', actions: assign({ fallback: 'too-slow' }) },
            ],
          },
        },
        // The live line is slow. Its recording is read as well, and whichever answers first is used.
        late: {
          entry: assign({ fallback: 'too-slow' }),
          invoke: {
            src: 'readClip',
            input: ({ context: { film, hint, base } }) => ({ film, hint: hint?.(), base }),
            onDone: { target: '#turn.settling', actions: assign({ words: ({ event }) => event.output }) },
            onError: { target: '#turn.failed', actions: assign({ trouble: ({ event }) => failureOf(event.error) }) },
          },
          on: {
            words: {
              guard: ({ event }) => event.words.text.trim() !== '',
              target: '#turn.settling',
              actions: assign({ words: ({ event }) => event.words, fallback: undefined }),
            },
            cancel: '#turn.cancelled',
          },
          after: { [DEADLINE_MS.lateWords]: { actions: 'dropLine' } },
          initial: 'quietly',
          states: { quietly: { after: { [SAYS_SLOW_AFTER_MS]: 'openly' } }, openly: {} },
        },
        // Called off, but what was filmed can still be brought back.
        dropping: {
          entry: 'stopFilming',
          on: { clip: { target: '#turn.cancelled', actions: 'keepClip' } },
          always: { guard: 'hasClip', target: '#turn.cancelled' },
        },
      },
    },

    recording: {
      invoke: {
        src: 'readClip',
        input: ({ context: { film, hint, base } }) => ({ film, hint: hint?.(), base }),
        onDone: { target: 'settling', actions: assign({ words: ({ event }) => event.output }) },
        onError: { target: 'failed', actions: assign({ trouble: ({ event }) => failureOf(event.error) }) },
      },
      on: { cancel: 'cancelled', close: 'rest' },
    },

    settling: {
      always: [
        // With no hands in the picture, any words that came back were made up. It has written "Thank you for watching!".
        { guard: ({ context }) => context.handsSeen === false, target: 'failed', actions: assign({ trouble: 'nothing-seen' }) },
        { guard: ({ context }) => Boolean(context.words?.text.trim()), target: 'read' },
        // The live line can miss a turn the recording catches.
        {
          guard: ({ context }) => !context.fallback,
          target: 'recording',
          actions: assign({ fallback: 'unknown' }),
        },
        { target: 'failed', actions: assign({ trouble: 'nothing-seen' }) },
      ],
    },

    read: {
      entry: emit(({ context }) => ({
        type: 'read',
        read: {
          id: context.film?.id ?? '',
          words: context.words ?? { text: '', confidence: null, segments: [] },
          clip: context.film?.clip ?? new Blob(),
          mirrored: context.mirrored,
          source: context.source,
          from: context.fallback ? 'recording' : 'live',
          unaskedAt: context.endedItself ? performance.now() : undefined,
        },
      })),
      always: 'rest',
    },

    failed: {
      on: {
        start: 'working',
        'read-file': { target: 'recording', actions: 'takeFile' },
        retry: { guard: 'hasClip', target: 'recording' },
        close: 'rest',
      },
    },

    cancelled: {
      on: {
        start: 'working',
        'read-file': { target: 'recording', actions: 'takeFile' },
        undo: { guard: 'hasClip', target: 'recording', actions: assign({ fallback: 'unknown' }) },
        close: 'rest',
      },
      after: { [UNDO_MS]: 'rest' },
    },
  },
})

export type TurnActor = ActorRefFrom<typeof turnMachine>
export type TurnSnapshot = SnapshotFrom<typeof turnMachine>
