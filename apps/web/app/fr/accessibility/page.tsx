import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'accessibility')

export default function FrenchAccessibilityPage() {
  return <PromisePage language="fr" page="accessibility" />
}
