'use client'

import { Broken } from '@/site/broken'

export default function FrenchError({ reset }: { reset: () => void }) {
  return <Broken language="fr" retry={reset} />
}
