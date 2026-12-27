import { NewsPage } from '@/site/pages/news-page'
import { siteMetadata } from '@/site/pages/page-frame'

export const metadata = siteMetadata('es', 'news')

export default function SpanishNewsPage() {
  return <NewsPage language="es" />
}
