import type { MetadataRoute } from 'next'
import { pathTo } from '@app/core/constants/jobs'
import { SERVER } from '@app/core/constants/origins'
import { DEMO, PITCH, SITE_PAGES, sitePath } from '@app/core/constants/site'
import { homePath, type Language, LANGUAGES, LOCALES } from '@app/core/i18n'
import { source } from '@/docs/source'

const inEach = (path: (language: Language) => string): MetadataRoute.Sitemap => {
  const languages = Object.fromEntries(LANGUAGES.map((id) => [LOCALES[id], `${SERVER}${path(id)}`]))
  return LANGUAGES.map((id) => ({ url: `${SERVER}${path(id)}`, alternates: { languages } }))
}

/** Every page anyone may find. What someone signed isn't one of them. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...inEach(homePath),
    ...(['sign', 'read', 'videos', 'calls', 'status'] as const).flatMap((place) => inEach((id) => pathTo(id, place))),
    ...SITE_PAGES.flatMap((page) => inEach((id) => sitePath(id, page))),
    ...[DEMO, PITCH, ...source.getPages().map(({ url }) => url)].map((path) => ({ url: `${SERVER}${path}` })),
  ]
}
