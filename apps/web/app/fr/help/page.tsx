import { HelpPage } from '@/site/pages/help-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'help')

export default function FrenchHelpPage() {
  return <HelpPage language="fr" />
}
