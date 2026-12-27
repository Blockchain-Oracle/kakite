import { type Language, homePath } from '../i18n/index.ts'

/** The pages round the product. Each exists in every language. */
export const SITE_PAGES = ['download', 'help', 'news', 'privacy', 'terms', 'accessibility', 'credits'] as const
export type SitePage = (typeof SITE_PAGES)[number]

export const sitePath = (language: Language, page: SitePage) => `${homePath(language).replace(/\/$/, '')}/${page}`

/** A page that's only in English: another language goes to its front page. */
export type AnyPage = SitePage | 'english-only'
export const samePageIn = (language: Language, page?: AnyPage) => (page && page !== 'english-only' ? sitePath(language, page) : homePath(language))

/** How it's built, for people who build. Only in English. */
export const DOCS = '/docs'
/** For whoever judges it: a list to go through, and the talk. Only in English. */
export const DEMO = '/demo'
export const PITCH = '/pitch'
export const CODE = 'https://github.com/Blockchain-Oracle/kakite'

/** Where someone tells us that something is wrong. Open to everyone once the code is. */
export const TELL_US = 'https://github.com/Blockchain-Oracle/kakite/issues'
export const THEIR_POLICIES = { signPrivacy: 'https://www.sign-speak.com/legal/privacy', signTerms: 'https://www.sign-speak.com/legal/customer', openai: 'https://platform.openai.com/docs/guides/your-data', composio: 'https://composio.dev/privacy' } as const
/** The day the pages about privacy, terms and accessibility last changed. */
export const PROMISES_CHANGED = '2026-12-27'
