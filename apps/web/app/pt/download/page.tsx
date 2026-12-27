import { DownloadPage } from '@/site/pages/download-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'download')

export default function PortugueseDownloadPage() {
  return <DownloadPage language="pt" />
}
