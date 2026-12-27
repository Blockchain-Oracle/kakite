import { DownloadPage } from '@/site/pages/download-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'download')

export default function EnglishDownloadPage() {
  return <DownloadPage language="en" />
}
