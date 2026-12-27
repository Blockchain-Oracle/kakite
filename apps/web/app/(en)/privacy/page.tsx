import { PromisePage } from '@/site/pages/promise-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'privacy')

export default function EnglishPrivacyPage() {
  return <PromisePage language="en" page="privacy" />
}
