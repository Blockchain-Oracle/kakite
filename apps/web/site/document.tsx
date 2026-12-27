import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { homePath, type Language, LANGUAGES, LOCALES } from '@app/core/i18n'
import { manifestPath } from './app-manifest'
import { INK } from './colours'
import { linkCard } from './link-card'
import { landingWords } from './landing/words'
import '../app/globals.css'

export const homeMetadata = (language: Language): Metadata => {
  const { title, description } = landingWords(language)
  return {
    title: `${PRODUCT_NAME} · ${title}`,
    description,
    alternates: { languages: Object.fromEntries(LANGUAGES.map((id) => [LOCALES[id], homePath(id)])) },
    manifest: manifestPath(language),
    appleWebApp: { title: PRODUCT_NAME, statusBarStyle: 'black-translucent' },
    ...linkCard(language, LOCALES[language]),
  }
}

/** The notch hangs from the top edge, so what's above it has its colour. */
export const viewport: Viewport = { themeColor: INK }
/** Where the work happens the page runs under the phone's own bars, and keeps clear of them itself. */
export const appViewport: Viewport = { ...viewport, viewportFit: 'cover' }

export function Document({ language, children }: { language: Language; children: ReactNode }) {
  return (
    <html lang={LOCALES[language]}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
