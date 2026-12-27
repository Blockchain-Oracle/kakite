import type { MetadataRoute } from 'next'
import { SERVER } from '@app/core/constants/origins'

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/judge/', '/share/'] }, sitemap: `${SERVER}/sitemap.xml` }
}
