import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'privacy')

export default function FrenchPrivacyPage() {
  return <PromisePage language="fr" page="privacy" />
}
