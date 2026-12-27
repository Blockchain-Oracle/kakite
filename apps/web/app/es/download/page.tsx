import { DownloadPage } from '@/site/pages/download-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'download')

export default function SpanishDownloadPage() {
  return <DownloadPage language="es" />
}
