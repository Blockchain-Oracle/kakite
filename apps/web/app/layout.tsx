import '@kakite/ui/look.css'
import { LOOK_BEFORE_DRAWING } from '@kakite/ui/look'
import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { NONCE } from '@/server/nonce.ts'

export const metadata: Metadata = { title: 'Kakite', description: 'You sign instead of talking. Kakite writes it where you’re typing, does what you ask, and signs back.' }
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // On a phone the keys push the page up, so the black shape stays right above them.
  interactiveWidget: 'resizes-content',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#1b1d23' }],
}

export default async function Layout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get(NONCE) ?? undefined
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LOOK_BEFORE_DRAWING }} /></head>
      <body>{children}</body>
    </html>
  )
}
