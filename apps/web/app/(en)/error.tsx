'use client'

import { Broken } from '@/site/broken'

export default function EnglishError({ reset }: { reset: () => void }) {
  return <Broken language="en" retry={reset} />
}
