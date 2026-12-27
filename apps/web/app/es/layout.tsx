import type { ReactNode } from 'react'
import { Document, homeMetadata } from '@/site/document'

export { viewport } from '@/site/document'
export const ensureStatic = 'navigation'
export const metadata = homeMetadata('es')

export default function SpanishLayout({ children }: { children: ReactNode }) {
  return <Document language="es">{children}</Document>
}
