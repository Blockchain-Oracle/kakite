import '@kakite/ui/look.css'
import { HOLD_WHAT_COMES_EARLY, LOOK_BEFORE_DRAWING } from '@kakite/ui/engine/before'
import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { NONCE } from '@/server/nonce.ts'

/** Our colours need a browser from 2024 or newer. In an older one nothing would be drawn right, so it's told instead. Written so even a very old one can read it. */
const TOO_OLD = "if(!(window.CSS&&CSS.supports&&CSS.supports('color','light-dark(red,red)')))location.replace('/old')"

export const metadata: Metadata = {
  title: 'Kakite',
  description: 'You sign instead of talking. Kakite writes it where you’re typing, does what you ask, and signs back.',
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // On a phone the keys push the page up, so the black shape stays right above them.
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#d3e0dc' },
    { media: '(prefers-color-scheme: dark)', color: '#232627' },
  ],
}

export default async function Layout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get(NONCE) ?? undefined
  return (
    <html lang="en" data-app="web" suppressHydrationWarning>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: TOO_OLD }} />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LOOK_BEFORE_DRAWING }} />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HOLD_WHAT_COMES_EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
