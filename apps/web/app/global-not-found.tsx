import type { Metadata, Viewport } from 'next'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { wordsFor } from '@app/core/i18n'
import { INK } from '@/site/colours'
import { Lost } from '@/site/lost'
import './globals.css'

export const metadata: Metadata = { title: `${wordsFor('en').notFound.title} · ${PRODUCT_NAME}` }
export const viewport: Viewport = { themeColor: INK }

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="antialiased">
        <Lost />
      </body>
    </html>
  )
}
