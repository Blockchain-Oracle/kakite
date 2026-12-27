'use client'

import { Broken } from '@/site/broken'

export default function PortugueseError({ reset }: { reset: () => void }) {
  return <Broken language="pt" retry={reset} />
}
