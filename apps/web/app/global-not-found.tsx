import type { Metadata } from 'next'
import { homePath, LANGUAGES, wordsFor } from '@app/core/i18n'
import './globals.css'

export const metadata: Metadata = { title: wordsFor('en').notFound.title }

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <main className="flex flex-col gap-12 p-6 sm:p-12">
          {LANGUAGES.map((language, index) => {
            const { notFound } = wordsFor(language)
            const Heading = index === 0 ? 'h1' : 'h2'
            return (
              <section key={language} lang={language} className="flex flex-col items-start gap-4">
                <Heading className="text-4xl font-semibold text-balance">{notFound.title}</Heading>
                <p className="text-xl text-pretty">{notFound.body}</p>
                <a
                  href={homePath(language)}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {notFound.action}
                </a>
              </section>
            )
          })}
        </main>
      </body>
    </html>
  )
}
