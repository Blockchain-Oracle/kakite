import Link from 'next/link'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { homePath, type Language, wordsFor } from '@app/core/i18n'
import { Intro } from '@app/ui/components/intro'

export function Home({ language }: { language: Language }) {
  const { home, language: switcher } = wordsFor(language)
  const other = language === 'en' ? 'es' : 'en'
  return (
    <main className="flex min-h-dvh flex-col justify-between gap-12 p-6 sm:p-12">
      <Intro name={PRODUCT_NAME} title={home.title} body={home.body} status={home.status} />
      <Link
        href={homePath(other)}
        hrefLang={other}
        lang={other}
        aria-label={switcher.label}
        className="inline-flex min-h-11 items-center self-start underline underline-offset-4"
      >
        {switcher.switchTo}
      </Link>
    </main>
  )
}
