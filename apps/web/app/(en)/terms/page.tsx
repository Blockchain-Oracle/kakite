import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'terms')

export default function EnglishTermsPage() {
  return <PromisePage language="en" page="terms" />
}
