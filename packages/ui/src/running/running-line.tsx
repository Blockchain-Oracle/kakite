import { useState } from 'react'
import type { Language } from '@app/core/i18n'
import { lineOf, runningWords } from '@app/core/i18n/running'
import { useIsOffline, useRunning } from '../hooks/use-running'

type RunningLineProps = { language: Language; base?: string; /** The page that says what still works. */ href: string; isOutside?: boolean }

/** The notch grows by a line while something is down, so nobody blames their own signing. */
export function RunningLine({ language, base, href, isOutside = false }: RunningLineProps) {
  const line = lineOf(runningWords(language), useRunning(base), useIsOffline())
  /** What it said last. It stays while the line folds away. */
  const [said, setSaid] = useState('')
  if (line && line !== said) setSaid(line)
  return (
    <output className="notch-status" data-on={line !== undefined}>
      <span>
        <a href={href} {...(isOutside && { target: '_blank', rel: 'noreferrer' })}>
          {line ?? said}
        </a>
      </span>
    </output>
  )
}
