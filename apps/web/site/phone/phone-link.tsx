'use client'

import Link from 'next/link'
import { pathTo } from '@app/core/constants/jobs'
import type { Language } from '@app/core/i18n'
import { useHow } from './how'

/** On a phone that can have it on its home screen, these words open the page where that's shown. Anywhere else they're only words. */
export function PhoneLink({ language, children }: { language: Language; children: string }) {
  const how = useHow()
  if (!how) return children
  return (
    <Link href={`${pathTo(language, 'sign')}#phone`} className="-my-3 inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">
      {children}
    </Link>
  )
}
