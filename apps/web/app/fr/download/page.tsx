import { DownloadPage } from '@/site/pages/download-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'download')

export default function FrenchDownloadPage() {
  return <DownloadPage language="fr" />
}
