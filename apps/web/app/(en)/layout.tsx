import type { ReactNode } from 'react'
import { Document, homeMetadata } from '@/site/document'

export { viewport } from '@/site/document'
export const ensureStatic = 'navigation'
export const metadata = homeMetadata('en')

export default function EnglishLayout({ children }: { children: ReactNode }) {
  return <Document language="en">{children}</Document>
}
