import { CreditsPage } from '@/site/pages/credits-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'credits')

export default function EnglishCreditsPage() {
  return <CreditsPage language="en" />
}
