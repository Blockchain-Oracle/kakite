import { CreditsPage } from '@/site/pages/credits-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'credits')

export default function FrenchCreditsPage() {
  return <CreditsPage language="fr" />
}
