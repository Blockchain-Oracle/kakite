import { HelpPage } from '@/site/pages/help-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'help')

export default function SpanishHelpPage() {
  return <HelpPage language="es" />
}
