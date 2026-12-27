import type { ReactNode } from 'react'
import { Document, homeMetadata } from '@/site/document'

export { viewport } from '@/site/document'
export const ensureStatic = 'navigation'
export const metadata = homeMetadata('fr')

export default function FrenchLayout({ children }: { children: ReactNode }) {
  return <Document language="fr">{children}</Document>
}
