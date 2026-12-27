'use client'

import { House } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { JOBS, pathTo } from '@app/core/constants/jobs'
import { homePath, isLanguage, type Language, wordsFor } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { buttonLook } from '@app/ui/components/button'
import { Astray } from './astray'

const never = () => () => {}
/** One page answers for every address that doesn't exist, so the language is read from the address itself. */
const languageHere = (): Language => {
  const [, first = ''] = location.pathname.split('/')
  return isLanguage(first) ? first : 'en'
}

export function Lost() {
  const language = useSyncExternalStore(never, languageHere, () => 'en' as const)
  const { notFound } = wordsFor(language)
  const { jobs } = frameWords(language)
  return (
    <Astray says="lost" language={language} title={notFound.title} body={notFound.body}>
      <a href={homePath(language)} className={`${buttonLook.primary} self-start`}>
        <House aria-hidden className="size-5" /> {notFound.action}
      </a>
      <nav className="astray-ways">
        {JOBS.map((job) => (
          <a key={job} href={pathTo(language, job)} className={buttonLook.quiet}>
            {jobs[job]}
          </a>
        ))}
      </nav>
    </Astray>
  )
}
