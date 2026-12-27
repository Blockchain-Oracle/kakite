// Reading a letter to someone: one sentence at a time, in order, until they stop her or press another sentence.
import { assign, fromPromise, setup } from 'xstate'
import { FILMS_AHEAD } from '../constants/reading'
import { type Failure, SigningError } from '../signing/contract'
import type { Line } from './sentences'
import type { Shelf } from './shelf'

type Context = {
  shelf: Shelf
  lines: Line[]
  at: number
  /** The film she's in now, or the one before it while the next is on its way. */
  film?: string
  /** Counts up, so the same sentence can be signed again from its start. */
  take: number
  trouble?: Failure
  /** A word they pressed, and what it means once we know. It leaves when she goes on. */
  word?: { text: string; meaning?: string; trouble?: Failure }
  /** She's signing what the word means, between two sentences of the letter. */
  isAside: boolean
  /** She had signed all of it, so after a word there's nothing to go on with. */
  isOver: boolean
}

type Event =
  | { type: 'open'; lines: Line[] }
  /** From a sentence they pressed, or from the top. */
  | { type: 'start'; at?: number }
  | { type: 'go'; at: number }
  | { type: 'pause' }
  | { type: 'go-on' }
  | { type: 'ended' }
  | { type: 'ask-word'; word: string }
  | { type: 'meaning'; meaning: string }
  | { type: 'no-meaning'; trouble: Failure }
  | { type: 'drop-word' }
  | { type: 'close' }

/** The next line there's something to sign in. */
const nextIn = (lines: Line[], from: number) => {
  const at = lines.findIndex(({ signed }, i) => i >= from && signed !== undefined)
  return at < 0 ? undefined : at
}
/** Back to the letter. */
const NO_WORD = { word: undefined, isAside: false, isOver: false }
/** She signs the meaning now, whatever she was doing. */
const explained = ({ word, take }: Context, meaning: string) => ({ word: word && { ...word, meaning }, isAside: true, trouble: undefined, take: take + 1 })
const isAsked = ({ context }: { context: Context }) => context.word !== undefined
const wasOver = ({ context }: { context: Context }) => context.isOver
const hasNext = ({ context: { lines, at } }: { context: Context }) => nextIn(lines, at + 1) !== undefined

export const readerMachine = setup({
  types: { context: {} as Context, events: {} as Event, input: {} as { shelf: Shelf } },
  actors: { film: fromPromise<string, { shelf: Shelf; text: string }>(({ input: { shelf, text } }) => shelf.film(text)) },
  actions: {
    /** This sentence and the next ones, at the same time. */
    prepare: ({ context: { shelf, lines, at, isAside } }) =>
      isAside ||
      shelf.prepare(
        lines
          .slice(at)
          .flatMap(({ signed }) => signed ?? [])
          .slice(0, FILMS_AHEAD + 1),
      ),
  },
}).createMachine({
  id: 'reader',
  context: ({ input: { shelf } }) => ({ shelf, lines: [], at: 0, take: 0, isAside: false, isOver: false }),
  initial: 'empty',
  on: {
    open: { target: '.ready', actions: assign(({ event }) => ({ lines: event.lines, at: nextIn(event.lines, 0) ?? 0, film: undefined, trouble: undefined, ...NO_WORD })) },
    close: { target: '.empty', actions: [({ context }) => context.shelf.clear(), assign({ lines: [], at: 0, film: undefined, trouble: undefined, ...NO_WORD })] },
    'no-meaning': { actions: assign(({ context: { word }, event: { trouble } }) => ({ word: word && { ...word, trouble } })) },
  },
  states: {
    empty: {},
    /** The letter is there. She hasn't started. */
    ready: {
      on: {
        start: { target: 'reading', actions: assign(({ context: { at, take }, event }) => ({ at: event.at ?? at, take: take + 1, ...NO_WORD })) },
        'ask-word': { actions: assign({ word: ({ event }) => ({ text: event.word }) }) },
        // They may have gone on before it came.
        meaning: { guard: isAsked, target: 'reading', actions: assign(({ context, event }) => explained(context, event.meaning)) },
        'drop-word': { actions: assign(NO_WORD) },
      },
    },
    reading: {
      initial: 'waiting',
      on: {
        go: { target: '.waiting', reenter: true, actions: assign(({ context, event }) => ({ at: event.at, take: context.take + 1, ...NO_WORD })) },
        'ask-word': { target: '.paused', actions: assign({ word: ({ event }) => ({ text: event.word }), isAside: false }) },
        meaning: { guard: isAsked, target: '.waiting', reenter: true, actions: assign(({ context, event }) => explained(context, event.meaning)) },
        'drop-word': [
          { guard: wasOver, target: '.done', actions: assign(NO_WORD) },
          { target: '.paused', actions: assign(NO_WORD) },
        ],
      },
      states: {
        waiting: {
          entry: [assign({ trouble: undefined }), 'prepare'],
          invoke: {
            src: 'film',
            input: ({ context: { shelf, lines, at, isAside, word } }) => ({ shelf, text: (isAside ? word?.meaning : lines[at]?.signed) ?? '' }),
            onDone: { target: 'signing', actions: assign({ film: ({ event }) => event.output }) },
            onError: { target: 'stopped', actions: assign({ trouble: ({ event: { error } }) => (error instanceof SigningError ? error.failure : 'unknown') }) },
          },
          on: { pause: 'paused' },
        },
        signing: {
          on: {
            pause: 'paused',
            ended: [
              // The word stays on the sheet until she goes on, and then she signs that sentence again from its start.
              { guard: ({ context }) => context.isAside && context.isOver, target: 'done', actions: assign({ isAside: false }) },
              { guard: ({ context }) => context.isAside, target: 'paused', actions: assign(({ context: { take } }) => ({ isAside: false, take: take + 1 })) },
              { guard: hasNext, target: 'waiting', actions: assign(({ context: { lines, at, take } }) => ({ at: nextIn(lines, at + 1) ?? at, take: take + 1, ...NO_WORD })) },
              { target: 'done' },
            ],
          },
        },
        // Her film stands still where it was. If it had come already, she goes on from there.
        paused: { on: { 'go-on': { target: 'waiting', actions: assign(({ context: { isAside } }) => (isAside ? {} : NO_WORD)) } } },
        done: {
          entry: assign({ isOver: true }),
          on: {
            start: { target: 'waiting', actions: assign(({ context: { lines, take }, event }) => ({ at: event.at ?? nextIn(lines, 0) ?? 0, take: take + 1, ...NO_WORD })) },
            'ask-word': { actions: assign({ word: ({ event }) => ({ text: event.word }) }) },
          },
        },
        stopped: { on: { 'go-on': 'waiting' } },
      },
    },
  },
})
