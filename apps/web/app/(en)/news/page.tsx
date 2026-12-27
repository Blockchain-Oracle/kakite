import { NewsPage } from '@/site/pages/news-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('en', 'news')

export default function EnglishNewsPage() {
  return <NewsPage language="en" />
}
