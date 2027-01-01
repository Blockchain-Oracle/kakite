// An app they connected: who they are there, whether it works, and what may just be done in it.
import { z } from 'zod'

/** What something does, as far as they decide about it. Money, passwords, codes and who may get in aren't here: those are always theirs. */
export const SORTS = ['reads', 'mine', 'others', 'gone'] as const
export type Sort = (typeof SORTS)[number]
export const Allows = z.enum(['always', 'ask', 'never'])
export type Allows = z.infer<typeof Allows>
export const MayDo = z.strictObject({ reads: Allows, mine: Allows, others: Allows, gone: Allows.exclude(['always']) })
export type MayDo = z.infer<typeof MayDo>
// Before the new permissions screen, saved settings could include automatic
// permanent deletion. Never treat a saved value as consent for that.
export function permissions<T extends Partial<MayDo>>(saved: T): T {
  const stored: string | undefined = saved.gone
  return stored === 'always' ? { ...saved, gone: 'ask' } : saved
}
/** Until they say otherwise. After reading something others wrote, what others will see asks anyway. */
export const USUAL_MAY: MayDo = { reads: 'always', mine: 'always', others: 'ask', gone: 'ask' }

/** `coming`: they're on its page. `broken`: they were signed out there. `off`: disconnected, and what was learned there is kept for the next time. */
export type AppStands = 'coming' | 'works' | 'broken' | 'off'

/** One thing that an app they added can do, in that app's own words. */
export type Does = {
  name: string
  says: string
  /** Stands for everything it says about itself. */ print: string
  /** They've said that it only looks, and it hasn't changed since. */ trusted?: boolean
  /** It has changed since they said that. */ changed?: boolean
  /** It says itself that it changes something, so this can't be said of it. */ changes?: boolean
  /** It says itself that it only looks. */ looks?: boolean
}

export type App = {
  id: string
  /** This change's place in its owner's own count, like a note's. */
  n: number
  /** What it's called at the service that carries it: the same for everybody who has this app. */
  app: string
  name: string
  /** Their address there. */
  who?: string
  /** Their own name for this one, when they have two: "Work". */
  called?: string
  stands: AppStands
  /** Only what they set for this one. The rest is as for every app. */
  may: Partial<MayDo>
  /** What this one is for, when another could do it too: "your shopping list". */
  uses: string[]
  /** Added by its address, so nobody has checked it. This is where it really is, whatever it calls itself. */
  host?: string
  does?: Does[]
  /** The other app ends it by itself then. */
  ends?: string
  stoodAt: string
  gone?: boolean
}

export const isOwn = ({ host }: Pick<App, 'host'>) => host !== undefined
/** Before it ends by itself they hear of it. */
const SOON_MS = 14 * 24 * 3_600_000
export const endsSoon = ({ ends }: Pick<App, 'ends'>, now = Date.now()) =>
  ends !== undefined && Date.parse(ends) - now < SOON_MS
/** It needs them: they were signed out there, or soon will be. */
export const needsThem = (app: Pick<App, 'stands' | 'ends'>) =>
  app.stands === 'broken' || (app.stands === 'works' && endsSoon(app))

/** One that can be connected. `key`: it has no page to sign in on, and wants a key. `not yet`: it doesn't let Kakite in. */
export type Offered = {
  app: string
  name: string
  does?: string
  how: 'page' | 'key' | 'not yet'
  /** Where its makers say how to get a key. */ help?: string
}
export type AppPage = { apps: Offered[]; next?: string }
/** What it could do there, in the app's own words. */
export type Could = { looks: string[]; changes: string[]; many: number }

export const MOST_USES = 20,
  MOST_CALLED = 40,
  MOST_USE = 80,
  MOST_ADDRESS = 500,
  MOST_KEY = 4_000
const id = z.uuid(),
  short = (most: number) =>
    z
      .string()
      .trim()
      .max(most)
      .refine((said) => !said.includes('\0'))
/** It sends emails. "Dad, by email" is any of these. */
export const isMail = (app: string) => /mail|outlook/i.test(app)
/** What an app is called at the service that carries it. */
export const AppName = z.string().regex(/^[a-z\d][\w-]{0,99}$/i)
export const ToApps = z.discriminatedUnion('do', [
  /** A new one, or one that was signed out. It answers with the page to go to. */
  z.strictObject({ do: z.literal('connect'), id, app: AppName }),
  /** An app that isn't in the list, by its address. */
  z.strictObject({ do: z.literal('add'), id, address: short(MOST_ADDRESS).min(1), key: short(MOST_KEY).optional() }),
  /** They're back from its page, with what that page gave them. */
  z.strictObject({ do: z.literal('came'), brought: z.string().max(8_000) }),
  /** They've seen what an app they added can do, and want it. */
  z.strictObject({ do: z.literal('keep'), id }),
  z.strictObject({ do: z.literal('set'), id, may: MayDo.partial().optional(), called: short(MOST_CALLED).optional() }),
  z.strictObject({ do: z.literal('inherit'), id }),
  z.strictObject({ do: z.literal('unuse'), id, use: z.string().max(MOST_USE) }),
  /** For an app they added: these only look, so they needn't ask. By their prints, so it's about exactly what they've read. */
  z.strictObject({ do: z.literal('trust'), id, prints: z.array(z.string().max(100)).min(1).max(200), on: z.boolean() }),
  z.strictObject({ do: z.literal('off'), id, forget: z.boolean() }),
])
export type ToApps = z.infer<typeof ToApps>
/** `to`: the page to open. `asks`: it was found, and wants a key. */
export type Answered = { person: string; apps: App[]; to?: string; asks?: 'key' }

/** Where an app's page brings them back to. */
export const CAME_BACK = '/apps/back'
/** And from there to the Mac app. */
export const CAME_BACK_APP = 'kakite://apps'

/** What most people have, for whoever has none yet. Any other is found by its name. */
export const FIRST_APPS: Offered[] = [
  ['gmail', 'Gmail'],
  ['googlecalendar', 'Google Calendar'],
  ['slack', 'Slack'],
  ['notion', 'Notion'],
  ['canva', 'Canva'],
  ['googledrive', 'Google Drive'],
  ['outlook', 'Outlook'],
  ['todoist', 'Todoist'],
  ['zoom', 'Zoom'],
  ['googledocs', 'Google Docs'],
  ['trello', 'Trello'],
  ['dropbox', 'Dropbox'],
  ['microsoft_teams', 'Microsoft Teams'],
  ['youtube', 'YouTube'],
].map(([app, name]) => ({ app: app!, name: name!, how: 'page' }))

/** Nobody can connect these, and still they're where people talk. Their pictures come with Kakite too. */
const NOT_CONNECTED = [
  ['discord', 'Discord'],
  ['googlemeet', 'Google Meet'],
  ['whatsapp', 'WhatsApp'],
  ['telegram', 'Telegram'],
  ['instagram', 'Instagram'],
  ['facebook', 'Facebook'],
  ['messages', 'Messages'],
  ['facetime', 'FaceTime'],
  ['notes', 'Notes'],
] as const
/** Every app whose picture comes with Kakite, by what it's called. */
const BY_NAME = new Map(
  [...FIRST_APPS.map(({ app, name }) => [app, name] as const), ...NOT_CONNECTED].map(([app, name]) => [
    name.toLowerCase(),
    app,
  ]),
)
export const WITH_A_PICTURE: ReadonlySet<string> = new Set(BY_NAME.values())
/** "WhatsApp" is "whatsapp", and an app we have no picture of is nothing. */
export const keyCalled = (name: string) => BY_NAME.get(name.trim().toLowerCase())
/** Which of them a page in a browser belongs to, as its title says it: "Inbox (3) - Gmail". */
export const knownIn = (title: string) =>
  title
    .split(/\s*[|·•]\s*|\s+[-–—]\s+/u)
    .findLast(keyCalled)
    ?.trim()

/** Of the ones anybody can connect, these are for writing to a person. Only these are offered under "Where do you write to Dad?". */
export const TO_PEOPLE = ['gmail', 'outlook', 'slack', 'microsoft_teams']

/** It can be asked something now. The note that it ends comes two weeks before it really does. */
export const usable = (app: Pick<App, 'stands' | 'ends'>) =>
  app.stands === 'works' && (!app.ends || Date.parse(app.ends) > Date.now())
