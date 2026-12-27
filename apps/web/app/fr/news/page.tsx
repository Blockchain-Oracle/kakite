import { NewsPage } from '@/site/pages/news-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('fr', 'news')

export default function FrenchNewsPage() {
  return <NewsPage language="fr" />
}
