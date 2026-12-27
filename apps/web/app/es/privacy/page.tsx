import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'privacy')

export default function SpanishPrivacyPage() {
  return <PromisePage language="es" page="privacy" />
}
