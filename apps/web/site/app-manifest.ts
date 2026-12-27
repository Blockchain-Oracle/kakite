import type { MetadataRoute } from 'next'
import { JOBS, pathTo } from '@app/core/constants/jobs'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { homePath, type Language, LOCALES } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { phoneWords } from '@app/core/i18n/phone'
import { INK } from './colours'

const inside = (language: Language, path: string) => `${homePath(language).replace(/\/$/, '')}${path}`
export const manifestPath = (language: Language) => inside(language, '/app.webmanifest')

/** What a phone needs to know to have it as an app: its name, its icons, where it opens and what can be shared to it. */
export function appManifest(language: Language): MetadataRoute.Manifest {
  const words = frameWords(language)
  return {
    // The same in every language: it's one app, and it opens in the language they use it in.
    id: '/',
    name: PRODUCT_NAME,
    short_name: PRODUCT_NAME,
    description: phoneWords(language).about,
    lang: LOCALES[language],
    dir: 'ltr',
    start_url: pathTo(language, 'sign'),
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: INK,
    categories: ['utilities', 'productivity'],
    icons: [
      { src: '/icons/app-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/app-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/any-shape-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/one-colour-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
    ],
    shortcuts: JOBS.map((job) => ({ name: words.jobs[job], short_name: words.short[job], url: pathTo(language, job), icons: [{ src: `/icons/${job}-96.png`, sizes: '96x96', type: 'image/png' }] })),
    // Taken in by public/sw.js, on the phone.
    share_target: {
      action: inside(language, '/share'),
      method: 'POST',
      enctype: 'multipart/form-data',
      params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'file', accept: ['video/*', '.mov', '.mp4', '.m4v', '.webm', '.mkv', 'image/*', 'application/pdf', '.pdf', 'text/plain', '.txt'] }] },
    },
  }
}

export const manifestAnswer = (language: Language) => Response.json(appManifest(language), { headers: { 'content-type': 'application/manifest+json' } })

/** Something was shared before the page's own worker was there to take it. What was in it is never read here. */
export const sharedTooEarly = (language: Language) => new Response(null, { status: 303, headers: { location: `${pathTo(language, 'read')}#share-lost`, 'cache-control': 'no-store' } })
