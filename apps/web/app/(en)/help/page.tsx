import { HelpPage } from '@/site/pages/help-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'help')

export default function EnglishHelpPage() {
  return <HelpPage language="en" />
}
