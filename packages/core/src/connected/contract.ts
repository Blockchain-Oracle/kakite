// Any app someone can connect, as our server lists it and our two apps show it. There is no list of ours:
// which apps there are, what they're called and what can be done in them all comes from the catalogue.
import * as z from 'zod/mini'
import { LANGUAGES } from '../i18n/index.ts'

export const appSlug = z.string().check(z.regex(/^[a-z0-9_][a-z0-9_-]{0,79}$/))

/** "sign-in": in that app's own window. "key": they paste a key from that app, on the page that makes the connection. */
export const WAYS = ['sign-in', 'key'] as const
export type Way = (typeof WAYS)[number]

export const app = z.object({ slug: appSlug, name: z.string(), about: z.string(), way: z.enum(WAYS) })
export type App = z.infer<typeof app>

/** `whose` is the address or name it belongs to there, when the app says so. */
export const connectedApp = z.object({ ...app.shape, whose: z.string(), at: z.number(), /** People write to each other in it, so an answer can be sent from here. */ sends: z.optional(z.boolean()) })
export type ConnectedApp = z.infer<typeof connectedApp>
export const connectedNow = z.object({ /** Our server can make connections at all. */ can: z.boolean(), on: z.array(connectedApp) })
export type ConnectedNow = z.infer<typeof connectedNow>

export const appsFound = z.object({ apps: z.array(app), /** How many fit, of which these are the first. */ all: z.number() })
export type AppsFound = z.infer<typeof appsFound>

export const connectRequest = z.object({ slug: appSlug, language: z.enum(LANGUAGES), /** The Mac app asks. They sign in in a browser, which is somebody else to us. */ isMac: z.optional(z.boolean()) })
export const connectLink = z.object({ address: z.url() })
export const endRequest = z.object({ slug: z.optional(appSlug) })

/** How signing in there ended. It comes back in the address. */
export const ENDINGS = ['connected', 'connect-refused', 'connect-lost'] as const
export type Ending = (typeof ENDINGS)[number]
export const isEnding = (how: string | null): how is Ending => ENDINGS.some((one) => one === how)
/** They signed in for the Mac app. What stands behind the # goes to it, and only the app that asked can use it. */
export const TO_MAC = 'to-mac'
/** Behind the #, so it's in nobody's record of visits: the ticket, and which app it's for, to show its logo. */
export const handBack = { write: (one: string, slug: string) => `${one}.${slug}`, read: (hash: string) => {
  const [one = '', slug] = hash.split('.')
  return { ticket: one, slug: appSlug.safeParse(slug).data }
} }
const ticket = z.string().check(z.regex(/^[\w-]{20,80}$/))
export const finishRequest = z.object({ ticket })
export const finished = z.object({ how: z.enum(ENDINGS) })
