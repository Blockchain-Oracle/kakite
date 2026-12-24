import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { type Language, wordsFor } from '@app/core/i18n'
import '../app/globals.css'

export const homeMetadata = (language: Language): Metadata => {
  const { home } = wordsFor(language)
  return {
    title: `${PRODUCT_NAME}: ${home.title}`,
    description: home.body,
    alternates: { languages: { en: '/', es: '/es' } },
  }
}

export function Document({ language, children }: { language: Language; children: ReactNode }) {
  return (
    <html lang={language}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
