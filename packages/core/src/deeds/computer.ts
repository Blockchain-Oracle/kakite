// What a computer does by itself. Each device says which of these it has, and the AI mixes them with everything else.
// A new one is one more entry here, and one function on the device that can do it. No request is named anywhere.
import { z } from 'zod'
import { FILL_IN } from './fill-in.ts'
import { MOST_FIND, MOST_WRITES, MOST_WRITTEN } from './pressing.ts'
import type { Deed } from './deed.ts'

/** About ten sheets. A longer one is a file. */
export const MOST_ON_A_PAGE = 24_000
const percent = z.number().min(0).max(100)
const on = z.boolean()
/** An app by the name people call it, the address of a page, or where a file is. */
const what = z.string().trim().min(1).max(2_000)
/** Undo says exactly which time it means. */
const which = z.string().max(80).optional().describe('Leave it out')

/** "Louder" is so much louder. */
const A_STEP = 15
/** Said without how much: first so soft, and then that much more each time. */
const SOFT = 45,
  SOFTER = 20,
  SOFTEST = 100
export const softerThan = (was: number) => (was ? Math.min(SOFTEST, was + SOFTER) : SOFT)
/** "A little more" stands there as long as there is any. */
export const canBeSofter = (now: number) => now < SOFTEST
const THE_SOUND = '(it|the sound|the volume|my volume|the computer|my computer)',
  ALL = '(it|everything|the screen|my screen|my mac|the computer|my computer)',
  OPEN = '(open up|open|launch|bring up|pull up|go to|switch to|start)',
  BESIDE = '(side by side|beside each other|next to each other)'
/** On a page in a browser they mean Kakite itself, so `kakite.ts` hears the same. */
export const DARK = [
    `(make|turn) ${ALL} dark`,
    '(turn on|switch on|switch to|use) dark mode',
    'dark mode [on]',
    'turn dark mode on',
  ],
  LIGHT = [
    `(make|turn) ${ALL} light [again]`,
    '(turn off|switch off) dark mode',
    '(turn on|switch to|use) light mode',
    'light mode',
    'turn dark mode off',
  ]

export const COMPUTER = {
  sound: {
    by: 'computer',
    says: 'Change the sound',
    said: [
      {
        with: { by: A_STEP },
        words: [
          'louder',
          `make ${THE_SOUND} louder`,
          `turn ${THE_SOUND} up`,
          'turn up the (sound|volume)',
          'volume up',
        ],
      },
      {
        with: { by: -A_STEP },
        words: [
          'quieter',
          `make ${THE_SOUND} quieter`,
          `turn ${THE_SOUND} down`,
          'turn down the (sound|volume)',
          'volume down',
        ],
      },
      { with: { off: true }, words: ['mute', `mute ${THE_SOUND}`, 'turn (off the sound|the sound off)', 'sound off'] },
      {
        with: { off: false },
        words: ['unmute', `unmute ${THE_SOUND}`, 'turn (on the sound|the sound on)', 'sound on'],
      },
      { words: ['(set|put|turn) [the] (sound|volume) (to|at) {to:level}'] },
      { words: ['volume [to|at] {to:level}'], noVerb: true },
    ],
    tells:
      'Change how loud their computer is. "to": exactly this loud, 0 to 100. "by": this much louder, or quieter with a minus. "off": silent, or not.',
    takes: z.strictObject({ to: percent.optional(), by: z.number().min(-100).max(100).optional(), off: on.optional() }),
  },
  softer: {
    by: 'computer',
    says: 'Make the screen softer',
    said: [
      { words: ['make (the|my) screen [(a bit|a little)] (softer|warmer|dimmer)', 'softer screen'] },
      // In a chat that's for whoever they write to.
      {
        words: [
          'my eyes (hurt|ache|are tired|are sore|are burning)',
          '(the|my) screen is too bright',
          '(the|my) screen hurts my eyes',
        ],
        noVerb: true,
      },
      { with: { how: 0 }, words: ['make (the|my) screen normal [again]', 'normal screen'] },
    ],
    tells:
      'Make the whole screen warmer and dimmer, for tired eyes. "how": 0 is how it always is, 100 is as soft as it gets. 45 is a good start.',
    takes: z.strictObject({ how: percent.optional() }),
  },
  dark: {
    by: 'computer',
    says: 'Dark or light',
    said: [
      { with: { on: true }, words: DARK },
      { with: { on: false }, words: LIGHT },
    ],
    tells: 'Make everything dark, or light again.',
    takes: z.strictObject({ on }),
  },
  captions: {
    by: 'computer',
    says: 'Captions',
    said: [
      {
        with: { on: true },
        words: ['(turn on|switch on|show) [the] captions', 'turn [the] captions on', 'captions on'],
      },
      {
        with: { on: false },
        words: ['(turn off|switch off|hide) [the] captions', 'turn [the] captions off', 'captions off'],
      },
    ],
    tells:
      'Captions for whatever plays on this computer: on or off, and how big their words are, 50 to 300. 100 is as usual.',
    takes: z.strictObject({ on: on.optional(), size: z.number().min(50).max(300).optional() }),
  },
  open: {
    by: 'computer',
    says: 'Open {what}',
    said: [
      {
        words: [
          // "Open the books" is about books. With "the" in front it's only an app when "app" stands behind it.
          `${OPEN} {what:app} [app]`,
          `${OPEN} the {what:app} app`,
          // A place inside an app that has an address of its own: "Show me my drafts."
          `(${OPEN}|show me|let me see|take me to) [all] (my|the) {what:page}`,
        ],
      },
    ],
    tells:
      'Open something in front of them: an app by its name, a page by its https address, or a file by its path. For directions, a shop or a video, open its page. Never a page that pays, sends or signs up by being opened. "in": a browser by its name, only when they named one. Without it, a page opens in the one they’re using.',
    takes: z.strictObject({ what, in: z.string().trim().min(1).max(80).optional() }),
  },
  apps: {
    by: 'computer',
    says: 'See which apps are open',
    tells: 'Which apps are on this computer, which are open, and which one is in front.',
    takes: z.strictObject({}),
    looks: true,
  },
  hide: {
    by: 'computer',
    says: 'Hide {these}',
    said: [
      { words: ['hide {these:apps} [app]', 'hide the {these:apps} app'] },
      {
        words: [
          `(close|hide|minimize|minimise|put away) (everything|all (my|the) (apps|windows)) (but|except) [for] {all_but:apps}`,
          'show [me] (only|nothing but) {all_but:apps}',
        ],
      },
      { with: {}, words: ['show [me] (the|my) desktop', 'hide (everything|all my apps|all my windows)'] },
    ],
    tells:
      'Hide apps, so their windows are out of the way and nothing is lost. "all_but": hide everything except these. "these": only these. Both empty shows the desktop.',
    takes: z.strictObject({ all_but: z.array(what).max(20).optional(), these: z.array(what).max(20).optional() }),
  },
  show: {
    by: 'computer',
    says: 'Show {these} again',
    said: [
      {
        words: ['(unhide|bring back|show) {these:apps} [app] again', 'unhide {these:apps}', 'bring {these:apps} back'],
      },
    ],
    tells: 'Show apps again that were hidden.',
    takes: z.strictObject({ these: z.array(what).max(20) }),
  },
  quit: {
    by: 'computer',
    says: 'Close {what}',
    said: [{ words: ['(close|quit|exit) {what:app} [app]', '(close|quit|exit) the {what:app} app'] }],
    tells: "Quit an app. It asks them itself about anything that isn't saved.",
    takes: z.strictObject({ what }),
    asks: true,
  },
  beside: {
    by: 'computer',
    says: 'Put {left} and {right} side by side',
    said: [
      {
        words: [
          `(put|open|show me) {left:app} and {right:app} ${BESIDE}`,
          '[put|show me] {left:app} (next to|beside) {right:app}',
          'put {left:app} [on the] left and {right:app} [on the] right',
        ],
      },
      { words: [`{left:app} and {right:app} ${BESIDE}`], noVerb: true },
    ],
    tells:
      'Put two windows beside each other: the one in front of the first app on the left, and of the second one on the right.',
    takes: z.strictObject({ left: what, right: what }),
  },
  use: {
    by: 'computer',
    says: 'Do it in {app}',
    tells: `Use an app on this computer by its own boxes and buttons, when it isn't among their connected apps or it has to happen in the very window in front of them: look somebody up, open a chat, put words in a box, press a button, go to a page of it. It goes step by step until the goal is reached. Nothing that others will see goes out: that waits for their yes by itself. Never for money, passwords or permissions.
"app": which one, by its name. Leave it out for the window in front of them. "goal": what should be there at the end, whole, so that somebody who only sees that window knows it: "Dad's chat is open, the message is in its box, and only Send is left." "find": names or words to look up in a search box. "writes": each text that belongs in a box, with what it is ("the message", "title", "time"), word for word as others will read it. "others": true when somebody else will see it.`,
    takes: z.strictObject({
      app: what.optional(),
      goal: z.string().trim().min(1).max(2_000),
      find: z.array(z.string().trim().min(1).max(200)).max(MOST_FIND).optional(),
      writes: z
        .array(
          z.strictObject({ what: z.string().trim().min(1).max(80), words: z.string().trim().min(1).max(MOST_WRITTEN) }),
        )
        .max(MOST_WRITES)
        .optional(),
      others: z.boolean(),
    }),
    reads: true,
    within: 120_000,
  },
  // Rule 22: an app that isn't connected, and they may be signed in there. `connect_app` asks for it before it offers to connect anything.
  ...FILL_IN,
  write_there: {
    by: 'computer',
    says: 'Write it in {app}',
    tells: 'Write a message to somebody in an app that isn’t connected, on the screen in front of them.',
    byRule: true,
    takes: z.strictObject({
      /** What it's called at the service that connects apps, and what people call it. */
      key: z.string().trim().min(1).max(100),
      app: what,
      /** As they call them. */ to: z.string().trim().min(1).max(200),
      address: z.string().trim().min(1).max(320).optional(),
      about: z.string().trim().min(1).max(300).optional(),
      words: z.string().trim().min(1).max(MOST_WRITTEN),
    }),
    reads: true,
    within: 120_000,
  },
  as_before: {
    by: 'computer',
    says: 'Put the windows back',
    said: [{ words: ['put (the|my) windows back [where they were|how they were|as they were]'] }],
    tells: 'Put the windows back where they were before the last "beside".',
    takes: z.strictObject({ which }),
  },
  page: {
    by: 'computer',
    says: 'Write the page',
    tells: `Write a whole page into the document that's open in front of them, where the cursor is: a letter, an invitation, notes, a plan. It only adds, and writes over nothing. "page": all of it in Markdown, with real headings, lists and tables where they help. What they didn't tell you stays open in there, like "[the time]", and you name it in your answer. "here": only when you were told that they've moved away. Then they're asked to click where it goes.
No document is open: when one of their connected apps makes documents from a whole text, use that, and open it for them. Otherwise open an app that writes documents with "use", until a new, empty document is there with the cursor in it. Then the page goes in there.`,
    takes: z.strictObject({ page: z.string().trim().min(1).max(MOST_ON_A_PAGE), here: z.boolean().optional() }),
  },
  page_out: {
    by: 'computer',
    says: 'Take the page out again',
    said: [{ words: ['take the page out [again]'] }],
    tells:
      'Take the page out again that you wrote last with "page", as long as nothing in there was changed since. Also before you write it anew: "shorter", "add Sam".',
    takes: z.strictObject({ which }),
  },
} as const satisfies Record<string, Deed>
export type OnComputer = keyof typeof COMPUTER
