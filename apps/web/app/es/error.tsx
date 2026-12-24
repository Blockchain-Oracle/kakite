'use client'

import { Broken } from '@/site/broken'

export default function SpanishError({ reset }: { reset: () => void }) {
  return <Broken language="es" retry={reset} />
}
