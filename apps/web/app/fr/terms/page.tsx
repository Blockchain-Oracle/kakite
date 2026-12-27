import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'terms')

export default function FrenchTermsPage() {
  return <PromisePage language="fr" page="terms" />
}
