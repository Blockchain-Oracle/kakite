import type { ReactNode } from 'react'
import { Document, homeMetadata } from '@/site/document'

export { viewport } from '@/site/document'
export const ensureStatic = 'navigation'
export const metadata = homeMetadata('pt')

export default function PortugueseLayout({ children }: { children: ReactNode }) {
  return <Document language="pt">{children}</Document>
}
