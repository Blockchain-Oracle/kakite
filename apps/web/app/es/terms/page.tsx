import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'terms')

export default function SpanishTermsPage() {
  return <PromisePage language="es" page="terms" />
}
