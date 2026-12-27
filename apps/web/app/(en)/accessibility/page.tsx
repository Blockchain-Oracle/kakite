import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'accessibility')

export default function EnglishAccessibilityPage() {
  return <PromisePage language="en" page="accessibility" />
}
