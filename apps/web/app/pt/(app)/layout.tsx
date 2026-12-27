import type { ReactNode } from 'react'
import { AppFrame } from '@/site/app-frame'

export { appViewport as viewport } from '@/site/document'

export default function PortugueseAppLayout({ children }: { children: ReactNode }) {
  return <AppFrame language="pt">{children}</AppFrame>
}
