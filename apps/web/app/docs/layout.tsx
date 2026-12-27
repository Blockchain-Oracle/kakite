import type { Metadata, Viewport } from 'next'
import { DocsLayout } from 'fumadocs-ui/layouts/notebook'
import { RootProvider } from 'fumadocs-ui/provider/next'
import type { ReactNode } from 'react'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { DEMO } from '@app/core/constants/site'
import { tryPath } from '@app/core/i18n'
import { Mark } from '@app/ui/components/mark'
import { source } from '@/docs/source'
import { INK } from '@/site/colours'
import { linkCard } from '@/site/link-card'
import '@/docs/docs.css'

export const viewport: Viewport = { themeColor: INK }
export const metadata: Metadata = { ...linkCard('docs'), title: { template: `%s · ${PRODUCT_NAME} docs`, default: `${PRODUCT_NAME} docs` } }

export default function DocsRoot({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <RootProvider theme={{ enabled: false }} search={{ options: { api: '/api/docs/search' } }}>
          <DocsLayout
            tree={source.getPageTree()}
            nav={{
              mode: 'top',
              url: '/',
              title: (
                <span className="flex items-center gap-2 text-lg font-semibold">
                  <Mark className="h-5 w-auto" /> {PRODUCT_NAME}
                </span>
              ),
            }}
            links={[
              { text: 'Try it', url: tryPath('en') },
              { text: 'For judges', url: DEMO },
            ]}
            sidebar={{ collapsible: false }}
            themeSwitch={{ enabled: false }}
          >
            {children}
          </DocsLayout>
        </RootProvider>
      </body>
    </html>
  )
}
