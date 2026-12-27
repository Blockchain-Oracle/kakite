import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'accessibility')

export default function PortugueseAccessibilityPage() {
  return <PromisePage language="pt" page="accessibility" />
}
