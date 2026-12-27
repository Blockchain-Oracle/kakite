// Our own server's addresses for connected apps, as the two apps call them.
import * as z from 'zod/mini'
import type { Language } from '../i18n/index.ts'
import { asJson, ask, type Call } from '../signing/ask.ts'
import { changedAct, type ChangeRequest, wentHow } from './act.ts'
import { appsFound, connectedNow, connectLink } from './contract.ts'

export const findApps = ({ words, ...call }: Call & { words: string }) => ask(appsFound, `/api/apps?q=${encodeURIComponent(words)}`, call)
export const connectedApps = (call: Call = {}) => ask(connectedNow, '/api/apps/mine', call)
/** Where to send them to sign in. */
export const linkFor = ({ slug, language, isMac, ...call }: Call & { slug: string; language: Language; isMac?: boolean }) => ask(connectLink, '/api/apps/connect', { ...call, ...asJson({ slug, language, isMac }) })
/** One app, or all of them. */
export const endApp = ({ slug, ...call }: Call & { slug?: string }) => ask(z.object({ isEnded: z.boolean() }), '/api/apps/end', { ...call, ...asJson({ slug }) })
export const logoAt = (slug: string, base = '') => `${base}/api/apps/logo/${slug}`

export const changeAct = ({ base, signal, ...change }: Call & ChangeRequest) => ask(changedAct, '/api/apps/change', { base, signal, ...asJson(change) })
/** `isAgain`: they were told that it may have happened already, or that it's from a while ago. */
export const doAct = ({ base, seal, isAgain }: Call & { seal: string; isAgain?: boolean }) => ask(wentHow, '/api/apps/do', { base, ...asJson({ seal, isAgain }) })
