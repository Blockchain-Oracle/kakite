import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'privacy')

export default function PortuguesePrivacyPage() {
  return <PromisePage language="pt" page="privacy" />
}
