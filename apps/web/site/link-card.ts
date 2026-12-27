import type { Metadata } from 'next'
import { SERVER } from '@app/core/constants/origins'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { type Language, LOCALES } from '@app/core/i18n'

/** What a link looks like in a chat. The name and the description are each page's own. */
export const linkCard = (picture: Language | 'docs' | 'demo', locale: string = LOCALES.en): Metadata => ({
  metadataBase: new URL(SERVER),
  openGraph: { type: 'website', siteName: PRODUCT_NAME, locale: locale.replace('-', '_'), images: [{ url: `/cards/${picture}.jpg`, width: 1200, height: 630, alt: 'Someone signing, and the English it became: I can’t come tomorrow. Can we meet on Thursday?' }] },
  twitter: { card: 'summary_large_image' },
})
