import { NewsPage } from '@/site/pages/news-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('pt', 'news')

export default function PortugueseNewsPage() {
  return <NewsPage language="pt" />
}
