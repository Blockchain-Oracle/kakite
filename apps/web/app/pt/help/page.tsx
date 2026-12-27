import { HelpPage } from '@/site/pages/help-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'help')

export default function PortugueseHelpPage() {
  return <HelpPage language="pt" />
}
