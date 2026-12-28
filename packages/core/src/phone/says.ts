// What a phone and a computer say to each other, so the phone can be the computer's camera. Our live line passes it on, and keeps none of it.
import { z } from 'zod'
import { IceServers } from '../signing/contract.ts'

export const PHONE_PATH = '/phone'
export const LONGEST_SAID = 30_000
/** The live line's own reasons to hang up. */
export const HUNG_UP = { noPass: 4401, anotherCame: 4409 } as const

/** The secret in the square, 128 random bits. Whoever has it can be this computer's camera, and nothing else. */
const Room = z.string().regex(/^[\w-]{22}$/)
export const isRoom = (word: unknown): word is string => Room.safeParse(word).success
export const newRoom = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).slice(0, 22).replaceAll('+', '-').replaceAll('/', '_')

export const Joins = z.discriminatedUnion('as', [
  z.strictObject({ as: z.literal('computer'), room: Room, pass: z.string().max(300) }),
  z.strictObject({ as: z.literal('phone'), room: Room }),
])
export type Joins = z.infer<typeof Joins>

const Name = z.string().max(60), Description = z.string().max(LONGEST_SAID)
/** Every offer has its own name, so an answer that comes late is never taken for the answer to a newer one. */
const id = z.uuid()
const Address = z.object({ candidate: z.string().max(1_000), sdpMid: z.string().max(20).nullish(), sdpMLineIndex: z.number().int().nullish(), usernameFragment: z.string().max(300).nullish() })
export const Said = z.union([
  /** From the live line itself, whenever the other one comes or goes. */
  z.strictObject({ here: z.boolean() }),
  z.strictObject({ id, offer: Description, iceServers: IceServers, computer: Name }),
  z.strictObject({ id, answer: Description, phone: Name }),
  z.strictObject({ id, found: Address }),
])
export type Said = z.infer<typeof Said>

/** Once they've met, straight from one to the other. The phone says it again and again, so its silence means something too. */
export const PhoneSays = z.strictObject({ camera: z.enum(['on', 'off', 'away', 'no']) })
export type PhoneSays = z.infer<typeof PhoneSays>
export const ComputerSays = z.strictObject({ want: z.boolean() })
export type ComputerSays = z.infer<typeof ComputerSays>

/** What a phone gets, whoever holds it, and what the computer gets, which has to be somebody's. */
export type PhoneWay = { address: string }
export type ComputerWay = PhoneWay & { pass: string; iceServers: IceServers }

/** Anything we don't know is left alone. */
export function readAs<T>(kind: z.ZodType<T>, raw: unknown): T | undefined {
  try { return kind.safeParse(JSON.parse(String(raw))).data } catch { return undefined }
}
