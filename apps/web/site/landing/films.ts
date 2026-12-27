import { HAND_TRACKS } from './hand-tracks'

export type FilmName = keyof typeof HAND_TRACKS

/** What each film says, in the English that was asked for and read back. */
export const FILMS: Record<FilmName, string> = {
  thursday: 'I can’t come tomorrow. Can we meet on Thursday?',
  saturday: 'See you all on Saturday.',
  late: 'I’m running late. Please start without me.',
  recipe: 'What can I make for dinner?',
  dinner: 'I’m having dinner with my mother on Saturday.',
  answer: 'No, I can’t see your screen.',
  laptop: 'Please bring your laptop.',
  about: 'Remind me about this.',
  water: 'What time does the water come back on?',
  asked: 'What did Sam ask me to do?',
}

/** The hands were followed fifteen times a second. */
export const secondsOf = (name: FilmName) => HAND_TRACKS[name].main.length / 15

export const filmOf = (name: FilmName) => `/signers/${name}.mp4`

export const PEOPLE = {
  you: { still: '/signers/you.webp', rest: '/signers/you-rest.mp4' },
  reader: { still: '/signers/reader.webp', rest: '/signers/reader-rest.mp4' },
  sam: { still: '/signers/sam.webp', rest: '/signers/sam-rest.mp4' },
} as const

export type Person = keyof typeof PEOPLE

export const APPS = {
  gmail: { name: 'Gmail', film: 'thursday' },
  whatsapp: { name: 'WhatsApp', film: 'saturday' },
  slack: { name: 'Slack', film: 'late' },
  chatgpt: { name: 'ChatGPT', film: 'recipe' },
} as const satisfies Record<string, { name: string; film: FilmName }>

export type AppId = keyof typeof APPS
export const APP_ORDER = ['gmail', 'whatsapp', 'slack', 'chatgpt'] as const satisfies AppId[]

export const JOB_ORDER = ['mail', 'read', 'plan', 'call', 'family'] as const
export type JobId = (typeof JOB_ORDER)[number]

export const appIcon = (name: AppId | 'calendar' | 'meet' | 'apple') => `/apps/${name}.svg`
