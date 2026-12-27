'use client'

import { SERVER } from '@app/core/constants/origins'
import { THEIR_POLICIES } from '@app/core/constants/site'
import type { SigningWords } from '@app/core/i18n/signing'
import { useDevice } from '../frame/device'
import { textButtonLook } from './button'

/** Ours, signed and in full, and Sign-Speak's own. Both open beside what they're doing. */
export function PolicyLinks({ words: { all, more } }: { words: Pick<SigningWords['facts'], 'all' | 'more'> }) {
  const { base } = useDevice()
  return (
    <p className="mt-2 -ml-2 flex flex-wrap gap-x-3">
      <a href={`${base ? SERVER : ''}${all.at}`} target="_blank" rel="noreferrer" className={textButtonLook}>
        {all.name}
      </a>
      <a href={THEIR_POLICIES.signPrivacy} target="_blank" rel="noreferrer" className={textButtonLook}>
        {more}
      </a>
    </p>
  )
}
