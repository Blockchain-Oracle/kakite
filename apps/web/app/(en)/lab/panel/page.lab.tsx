import { Suspense } from 'react'
import { PanelScreens } from '@/lab/panel-screens'

export default function Page() {
  return (
    <Suspense>
      <PanelScreens />
    </Suspense>
  )
}
