import { Suspense } from 'react'
import { Screens } from '@/lab/screens'

/** Every state of the signing screens, one at a time: /lab/screens?state=differs&language=es */
export default function ScreensPage() {
  return (
    <Suspense>
      <Screens />
    </Suspense>
  )
}
