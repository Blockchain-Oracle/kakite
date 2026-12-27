'use client'

import { RotateCcw } from 'lucide-react'
import { sitePath } from '@app/core/constants/site'
import { type Language, wordsFor } from '@app/core/i18n'
import { Button, buttonLook } from '@app/ui/components/button'
import { Astray } from './astray'

export function Broken({ language, retry }: { language: Language; retry: () => void }) {
  const { error } = wordsFor(language)
  return (
    <Astray says="broken" language={language} title={error.title} body={error.body}>
      <div className="astray-ways">
        <Button look="primary" onClick={retry}>
          <RotateCcw aria-hidden className="size-5" /> {error.action}
        </Button>
        <a href={sitePath(language, 'help')} className={buttonLook.quiet}>
          {error.help}
        </a>
      </div>
    </Astray>
  )
}
