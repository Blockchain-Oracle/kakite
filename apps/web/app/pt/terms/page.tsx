import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'terms')

export default function PortugueseTermsPage() {
  return <PromisePage language="pt" page="terms" />
}
