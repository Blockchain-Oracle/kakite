// What the two sides of a talk by link say to each other. Our live line looks at who it's from and who it's for, and passes the rest on unread.
import { z } from 'zod'
import { IceServers } from '../signing/contract.ts'
import { Language } from '../languages.ts'
import { ROOM } from './numbers.ts'

export const TALK_AT = '/t',
  TALK_PATH = '/talk'
/** Behind the address in the square, so Kakite knows who's in the same room. The link that's sent hasn't got it. */
export const HERE_MARK = '#here'
/** The longest thing that's ever said at once, in letters. */
export const LONGEST_SAID = 40_000
/** The live line's own reasons to hang up. */
export const HUNG_UP = { noPass: 4401, anotherCame: 4409, over: 4410, full: 4429 } as const

/** Three words, so it can be read out. */
export const TalkCode = z
  .string()
  .max(40)
  .regex(/^[a-z]+-[a-z]+-[a-z]+$/)
export const isTalkCode = (code: string) => TalkCode.safeParse(code).success
/** In what it travels when a sentence is heard again. */
export const HEARING_PASS = 'x-kakite-hears'
/** One link of theirs. */
export type TalkLink = {
  code: string
  address: string
  madeAt: string
  /** Whoever was let in gets this from its owner. With it a sentence that isn't English can be heard once more, and the owner pays. */
  pass: string
}

export const MOST_NAME = 60
/** The way they typed it, without what can't be seen. */
export const cleanName = (name: string) =>
  name
    .normalize('NFC')
    .replaceAll(/[\p{C}\p{Zl}\p{Zp}]/gu, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .slice(0, MOST_NAME)
const Name = z
  .string()
  .max(MOST_NAME)
  .refine((name) => name !== '' && cleanName(name) === name)
/** Who somebody is in here. The live line makes it from a secret only they have, so nobody can say they're somebody else. */
const Id = z.string().regex(/^[\w-]{22}$/)
/** The page they're on right now. A new one after every load, so the other side knows that the old way to them is gone. */
const Visit = z.uuid()

export const ComesIn = z.discriminatedUnion('as', [
  /** `has`: everybody they've let in already, for a line that was started again and knows nobody. The yes was for that name. */
  z.strictObject({
    as: z.literal('host'),
    code: TalkCode,
    pass: z.string().max(300),
    visit: Visit,
    has: z.array(z.strictObject({ id: Id, name: Name })).max(ROOM.knows),
  }),
  z.strictObject({
    as: z.literal('guest'),
    code: TalkCode,
    secret: z.uuid(),
    visit: Visit,
    name: Name,
    /** In the same room as whoever signs. */ isHere: z.boolean(),
  }),
])
export type ComesIn = z.infer<typeof ComesIn>

const Stands = z.enum(['door', 'in', 'no'])
export type Stands = z.infer<typeof Stands>
export const Guest = z.object({
  id: Id,
  name: Name,
  isHere: z.boolean(),
  stands: Stands,
  /** Their page is open, and its line isn't broken. */ isThere: z.boolean(),
  visit: Visit,
})
export type Guest = z.infer<typeof Guest>

/* ---------- what the live line says itself ---------- */

export const You = z.object({
  id: Id,
  stands: Stands,
  /** At the same table. Whoever signs can say so too. */ isHere: z.boolean(),
  /** The page of whoever signs, while it's there. Another one knows nothing of what was said before. */ host: Visit.nullable(),
  /** Some page of theirs was told that somebody is at the door. */ isTold: z.boolean(),
  /** Whoever signs knows that their words aren't kept, or are again. */ forget: z.boolean().optional(),
  mayAskAgain: z.boolean(),
  /** Everybody else, once they're in. */ others: z.array(Guest),
})
export type You = z.infer<typeof You>
export const RoomSays = z.union([
  z.object({ you: You }),
  z.object({ alive: z.literal(true) }),
  /** Only to whoever signs. `wishes`: who doesn't want their words kept, or does again, also when they've left. */
  z.object({ guests: z.array(Guest), wishes: z.array(z.object({ id: Id, forget: z.boolean() })).default([]) }),
  z.object({ from: z.union([z.literal('host'), Id]), says: z.unknown() }),
])
export type RoomSays = z.infer<typeof RoomSays>
/** To every other page of Kakite they have open: who's at the door of their link, while its talk is open nowhere. */
export const AtDoor = z.object({
  door: z.object({ code: TalkCode, guests: z.array(z.object({ id: Id, name: Name })) }),
})
export type AtDoor = z.infer<typeof AtDoor>
/** What's asked of the live line itself. */
export const ToRoom = z.union([
  z.strictObject({ let: Id, to: z.enum(['in', 'no']) }),
  z.strictObject({ knocks: z.literal(true) }),
  /** In the same room as whoever signs, or somewhere else. Everybody says it of themselves, and whoever signs of anybody. */
  z.strictObject({ isHere: z.boolean(), who: Id.optional() }),
  z.strictObject({ leaves: z.literal(true) }),
  /** Their words aren't kept, or are again. It goes through here, so it gets there also from somebody who was just taken out. */
  z.strictObject({ forget: z.boolean() }),
  /** Whoever signs has heard that. */
  z.strictObject({ knows: Id, forget: z.boolean() }),
  /** It's answered with the same, so both sides notice a line that died without a word. */
  z.strictObject({ alive: z.literal(true) }),
])
export type ToRoom = z.infer<typeof ToRoom>
/** `all`: everybody who's in. */
export const Passed = z.strictObject({ to: z.union([z.enum(['host', 'all']), Id]), says: z.unknown() })
export type From = 'host' | (string & {})

/* ---------- from one to the other ---------- */

const Address = z.object({
  candidate: z.string().max(1_000),
  sdpMid: z.string().max(20).nullish(),
  sdpMLineIndex: z.number().int().nullish(),
  usernameFragment: z.string().max(300).nullish(),
})
const Description = z.string().max(LONGEST_SAID)
/** For the pictures and the sound, straight from one to the other. Every try has its own name, so what comes late is never taken for a newer one. */
export const Joining = z.union([
  z.strictObject({ id: z.uuid(), offer: Description }),
  z.strictObject({ id: z.uuid(), answer: Description }),
  z.strictObject({ id: z.uuid(), found: Address }),
  /** Whoever offers: do it again. */ z.strictObject({ again: z.literal(true) }),
])
export type Joining = z.infer<typeof Joining>

const Words = z.string().max(4_000),
  Said = z.string().max(80)
/** A sentence of theirs, the way a browser hears it. */
export const Hearing = z.strictObject({
  id: Said,
  words: Words,
  isFinal: z.boolean(),
  unsure: z
    .array(z.strictObject({ word: Words, or: Words.optional() }))
    .max(40)
    .optional(),
  isUnclear: z.boolean().optional(),
  /** What was spoken. Nothing: English. */ language: Language.optional(),
  /** It wasn't English, and nobody could tell what it was. */ isGuess: z.boolean().optional(),
  /** From 0 to 1, over all of it: whose phone was nearer. */ loud: z.number().optional(),
})
export type FarHearing = z.infer<typeof Hearing>

/** What their device can do, and what they want. */
export const Is = z.strictObject({
  /** What they spoke last, and until they've said something, what their browser is set to. They're answered in it. */
  language: Language,
  /** Its own browser can write down what they say, and it can do that while the microphone is also sent to somebody. */
  can: z.strictObject({ hear: z.boolean(), both: z.boolean() }),
  /** `types`: they don't talk in here, or can't be heard. */
  mic: z.enum(['on', 'off', 'types']),
  camera: z.boolean(),
  /** They sign themselves. So they're looked at, and nobody listens. */
  signs: z.boolean(),
  /** Their words go as soon as the next ones come. */
  forget: z.boolean(),
})
export type Is = z.infer<typeof Is>

/** What a voice does on their device. `isLast`: it's over, one way or another. */
export const VoiceNews = z.strictObject({
  id: z.uuid(),
  is: z.enum(['begins', 'goes on', 'said', 'cannot', /** Their browser wants a press first. */ 'press', 'stopped']),
  upTo: z.number().int().optional(),
})
export type VoiceNews = z.infer<typeof VoiceNews>

const Loud = z.number().min(0).max(1)
/** `n`: it mustn't get lost, so it's said again until the other side has it. */
const n = z.number().int()
export const FromGuest = z.union([
  /** `isBack`: they've just come, or come back, and know nothing of it any more. */
  z.strictObject({ is: Is, isBack: z.boolean() }),
  z.strictObject({ heard: Hearing, n: n.optional() }),
  z.strictObject({ typed: z.strictObject({ id: Said, words: Words }), n }),
  z.strictObject({ loud: Loud }),
  /** There's a voice, or it stopped. */
  z.strictObject({ talks: z.boolean() }),
  z.strictObject({ voice: VoiceNews }),
  z.strictObject({ join: Joining }),
])
export type FromGuest = z.infer<typeof FromGuest>

/** One line of the talk, the way everybody sees it. `by`: whoever signs, or somebody's name in here. */
export const Shown = z.strictObject({
  id: z.string().max(120),
  by: z.union([z.literal('host'), Id]),
  name: z.string().max(MOST_NAME).optional(),
  words: Words,
  /** In their language, when it's another one. */ theirs: Words.optional(),
  isDraft: z.boolean(),
  /** Not said yet. */ waits: z.boolean().optional(),
  /** This may be missing in what they read, so they see both. */ lost: z.enum(['not', 'number']).optional(),
})
export type Shown = z.infer<typeof Shown>
export const TURNS = ['listening', 'talking', 'signing', 'you', 'reading', 'saying'] as const

export const FromHost = z.union([
  /** Their line was gone for a moment. Whatever they haven't got yet is said again. */
  z.strictObject({ hello: z.literal(true) }),
  /** All of these have come. */
  z.strictObject({ got: z.array(n).max(200) }),
  z.strictObject({
    /** Another one after whoever signs has loaded their page again. */ talk: z.uuid(),
    lines: z.array(Shown).max(200),
    gone: z.array(z.string().max(120)).max(200),
    /** What they had before doesn't count. */ isAll: z.boolean(),
  }),
  z.strictObject({
    turn: z.enum(TURNS),
    /** They're on another page of Kakite. */ isAway: z.boolean(),
    /** Their camera is on, and shown. */ camera: z.boolean(),
    /** They sign with their left hand, so their picture was turned round for whoever reads it. */ isTurned:
      z.boolean(),
  }),
  z.strictObject({
    say: z.strictObject({
      id: z.uuid(),
      words: Words,
      language: Language,
      loud: z.number().int(),
      /** How many pieces of the voice come after this. None: they read it. */ pieces: z.number().int().max(200),
    }),
  }),
  z.strictObject({
    piece: z.strictObject({ id: z.uuid(), at: z.number().int(), sound: z.string().max(LONGEST_SAID) }),
  }),
  z.strictObject({ hush: z.literal(true) }),
  /** Who writes down what this one says: their own browser, the one of whoever signs, or nobody. Then who needs their sound: the others, or whoever signs. */
  z.strictObject({
    ear: z.enum(['own', 'sent', 'none']),
    sends: z.boolean(),
    toHost: z.boolean(),
    /** Somebody else is there who can't hear them, and only reads them. */ isUnheard: z.boolean().optional(),
    /** What isn't English is heard once more with this, and whoever signs pays for it. */ pass: z
      .string()
      .max(100)
      .optional(),
  }),
  /** Whom they see and hear straight, without us. */
  z.strictObject({ meets: z.array(Id).max(ROOM.most), ways: IceServers }),
  z.strictObject({ join: Joining }),
])
export type FromHost = z.infer<typeof FromHost>
/** Two guests only ever join their pictures and their sound. */
export const FromOther = z.strictObject({ join: Joining })
export type FromOther = z.infer<typeof FromOther>
