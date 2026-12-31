// What a computer or a phone can do for a job by itself. Each device says which of these it has, and the brain mixes them with everything else.
// A new ability is one more entry here, and one function on the device that can do it. No request is named anywhere.
import { z } from 'zod'
import { MOST_FIND, MOST_WRITES, MOST_WRITTEN, type Holds } from './pressing.ts'

/** About ten sheets. A longer one is a file. */
export const MOST_ON_A_PAGE = 24_000
const percent = z.number().min(0).max(100)
const on = z.boolean()
/** An app by the name people call it, the address of a page, or where a file is. */
const what = z.string().trim().min(1).max(2_000)
/** Undo says exactly which time it means. */
const which = z.string().max(80).optional().describe('Leave it out')

type Is = {
  says: string
  with: z.ZodType
  /** It only looks. */ looks?: boolean
  /** It can lose something they haven't saved, so it needs a yes. */ asks?: boolean
  /** What it says has words in it that others wrote. */ reads?: boolean
  /** It takes this long at the most, when that's more than a moment. */ takes?: number
}
export const ABILITIES = {
  sound: {
    says: 'Change how loud their computer is. "to": exactly this loud, 0 to 100. "by": this much louder, or quieter with a minus. "off": silent, or not.',
    with: z.strictObject({ to: percent.optional(), by: z.number().min(-100).max(100).optional(), off: on.optional() }),
  },
  softer: {
    says: 'Make the whole screen warmer and dimmer, for tired eyes. "how": 0 is how it always is, 100 is as soft as it gets. 45 is a good start.',
    with: z.strictObject({ how: percent }),
  },
  dark: { says: 'Make everything dark, or light again.', with: z.strictObject({ on }) },
  captions: {
    says: 'Captions for whatever plays on this computer: on or off, and how big their words are, 50 to 300. 100 is as usual.',
    with: z.strictObject({ on: on.optional(), size: z.number().min(50).max(300).optional() }),
  },
  open: {
    says: 'Open something in front of them: an app by its name, a page by its https address, or a file by its path. For directions, a shop or a video, open its page. Never a page that pays, sends or signs up by being opened. "in": a browser by its name, only when they named one. Without it, a page opens in the one they’re using.',
    with: z.strictObject({ what, in: z.string().trim().min(1).max(80).optional() }),
  },
  apps: {
    says: 'Which apps are on this computer, which are open, and which one is in front.',
    with: z.strictObject({}),
    looks: true,
  },
  hide: {
    says: 'Hide apps, so their windows are out of the way and nothing is lost. "all_but": hide everything except these. "these": only these. Both empty shows the desktop.',
    with: z.strictObject({ all_but: z.array(what).max(20).optional(), these: z.array(what).max(20).optional() }),
  },
  show: { says: 'Show apps again that were hidden.', with: z.strictObject({ these: z.array(what).max(20) }) },
  quit: {
    says: "Quit an app. It asks them itself about anything that isn't saved.",
    with: z.strictObject({ what }),
    asks: true,
  },
  beside: {
    says: 'Put two windows beside each other: the one in front of the first app on the left, and of the second one on the right.',
    with: z.strictObject({ left: what, right: what }),
  },
  use: {
    says: `Use an app on this computer by its own boxes and buttons, when it isn't among their connected apps or it has to happen in the very window in front of them: look somebody up, open a chat, put words in a box, press a button, go to a page of it. It goes step by step until the goal is reached. Nothing that others will see goes out: that waits for their yes by itself. Never for money, passwords or permissions.
"app": which one, by its name. Leave it out for the window in front of them. "goal": what should be there at the end, whole, so that somebody who only sees that window knows it: "Dad's chat is open, the message is in its box, and only Send is left." "find": names or words to look up in a search box. "writes": each text that belongs in a box, with what it is ("the message", "title", "time"), word for word as others will read it. "others": true when somebody else will see it.`,
    with: z.strictObject({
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
    takes: 120_000,
  },
  as_before: {
    says: 'Put the windows back where they were before the last "beside".',
    with: z.strictObject({ which }),
  },
  page: {
    says: `Write a whole page into the document that's open in front of them, where the cursor is: a letter, an invitation, notes, a plan. It only adds, and writes over nothing. "page": all of it in Markdown, with real headings, lists and tables where they help. What they didn't tell you stays open in there, like "[the time]", and you name it in your answer. "here": only when you were told that they've moved away. Then they're asked to click where it goes.
No document is open: when one of their connected apps makes documents from a whole text, use that, and open it for them. Otherwise open an app that writes documents with "use", until a new, empty document is there with the cursor in it. Then the page goes in there.`,
    with: z.strictObject({ page: z.string().trim().min(1).max(MOST_ON_A_PAGE), here: z.boolean().optional() }),
  },
  page_out: {
    says: 'Take the page out again that you wrote last with "page", as long as nothing in there was changed since. Also before you write it anew: "shorter", "add Sam".',
    with: z.strictObject({ which }),
  },
} as const satisfies Record<string, Is>
export type Ability = keyof typeof ABILITIES
export const Ability = z.enum(Object.keys(ABILITIES) as [Ability, ...Ability[]])
/** What goes with each of them. */
export type With<Name extends Ability> = z.infer<(typeof ABILITIES)[Name]['with']>
export const abilityOf = (name: Ability): Is => ABILITIES[name]

/** What a device says when it has done one. `undo` is the same or another ability that puts back what was there. */
export type Did = {
  said: string
  undo?: { does: Ability; with: Record<string, unknown> }
  /** All that's left is one press, and that needs their yes. */ holds?: Holds
}
/** It couldn't, and why, in words a person can read. */
export class Cannot extends Error {}
/** `job`: the request it's for. */
export type DoesHere = Partial<Record<Ability, (what: never, job: string) => Promise<Did>>>
