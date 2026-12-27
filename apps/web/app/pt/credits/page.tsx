import { CreditsPage } from '@/site/pages/credits-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'credits')

export default function PortugueseCreditsPage() {
  return <CreditsPage language="pt" />
}
