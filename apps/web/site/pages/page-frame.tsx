import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { type AnyPage, type SitePage, sitePath } from '@app/core/constants/site'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { type Language, LANGUAGES, LOCALES, tryPath } from '@app/core/i18n'
import { FIRST_LINES } from '../landing/first-lines'
import { Footer } from '../landing/footer'
import { Header } from '../landing/header'
import { landingWords } from '../landing/words'
import { siteWords } from './words'
import './pages.css'

export function siteMetadata(language: Language, page: SitePage): Metadata {
  const { title, about } = siteWords(language)[page]
  return {
    title: title.includes(PRODUCT_NAME) ? title : `${title} · ${PRODUCT_NAME}`,
    description: about,
    alternates: { canonical: sitePath(language, page), languages: Object.fromEntries(LANGUAGES.map((id) => [LOCALES[id], sitePath(id, page)])) },
  }
}

/** Every page round the product hangs from the same header and ends in the same footer as the front page. */
export function PageFrame({ language, page, children }: { language: Language; page: AnyPage; children: ReactNode }) {
  const words = landingWords(language)
  const tryHref = tryPath(language)
  return (
    <>
      <Link href={tryHref} className="fixed top-3 left-3 z-60 -translate-y-24 rounded-full bg-white px-5 py-3 font-semibold focus:translate-y-0">
        {words.skip}
      </Link>
      <Header words={words} language={language} firstLines={FIRST_LINES} page={page} />
      <main className="pb-24 lg:pb-32">{children}</main>
      <Footer words={words} tryHref={tryHref} language={language} page={page} />
    </>
  )
}

export const WRAP = 'mx-auto w-[min(90%,84.375rem)]'
export const dayIn = (language: Language, day: string) => new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(day))
