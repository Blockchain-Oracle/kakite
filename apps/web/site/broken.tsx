'use client'

import { type Language, wordsFor } from '@app/core/i18n'

export function Broken({ language, retry }: { language: Language; retry: () => void }) {
  const { error } = wordsFor(language)
  return (
    <main className="flex min-h-dvh flex-col items-start gap-4 p-6 sm:p-12">
      <h1 className="text-4xl font-semibold text-balance">{error.title}</h1>
      <p className="text-xl text-pretty">{error.body}</p>
      <button type="button" onClick={retry} className="min-h-11 underline underline-offset-4">
        {error.action}
      </button>
    </main>
  )
}
