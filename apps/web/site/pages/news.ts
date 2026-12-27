import type { SiteWords } from './words'

export type Release = { id: keyof SiteWords['news']['list']; on: string; version: string }
/** Newest first. The words for each are in every language's `news.list`. */
export const RELEASES: readonly Release[] = [{ id: 'first', on: '2026-12-27', version: '1.0' }]
