import type { Language } from '../i18n'

/** The four things it does, in the order they're always shown. */
export const JOBS = ['sign', 'read', 'videos', 'calls'] as const
export type Job = (typeof JOBS)[number]

/** Places beside the jobs: what they signed, the apps they connected, what they taught it, and whether it's all running. */
export type Place = Job | 'kept' | 'apps' | 'mine' | 'status'

const PATH: Record<Place, string> = { sign: '/try', read: '/read', videos: '/videos', calls: '/calls', kept: '/kept', apps: '/apps', mine: '/words', status: '/status' }
export const pathTo = (language: Language, place: Place) => (language === 'en' ? PATH[place] : `/${language}${PATH[place]}`)

/** A job is only offered once it really works. */
export const READY = ['sign', 'read', 'videos', 'calls'] as const satisfies Job[]
export const isReady = (job: Job) => (READY as readonly Job[]).includes(job)
