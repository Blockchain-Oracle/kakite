import { CreditsPage } from '@/site/pages/credits-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'credits')

export default function SpanishCreditsPage() {
  return <CreditsPage language="es" />
}
