import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'accessibility')

export default function SpanishAccessibilityPage() {
  return <PromisePage language="es" page="accessibility" />
}
