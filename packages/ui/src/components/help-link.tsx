'use client'

import { type HelpFix, helpPath } from '@app/core/help/fixes'
import { SERVER } from '@app/core/constants/origins'
import type { Language } from '@app/core/i18n'
import { useDevice } from '../frame/device'
import { textButtonLook } from './button'

/** Opens the longer answer beside what they're doing, so nothing they signed is lost. */
export function HelpLink({ fix, language, children }: { fix: HelpFix; language: Language; children: string }) {
  // The Mac app's screens aren't on our address, so there the link needs it in full.
  const { base } = useDevice()
  return (
    <a href={`${base ? SERVER : ''}${helpPath(language, fix)}`} target="_blank" rel="noreferrer" className={`${textButtonLook} -ml-2`}>
      {children}
    </a>
  )
}
