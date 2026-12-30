import { behind } from '@kakite/server/shared'
import { env } from '@kakite/server/env'
import type { Metadata } from 'next'
import { cache } from 'react'
import { GuestFoot, GuestHeadline } from './guest-foot.tsx'
import { Watch } from './watch.tsx'
import './watch.css'

type At = { params: Promise<{ code: string }> }
const found = cache(behind)
const ABOUT = 'Somebody signs it, with the words beside it. You need no account.'

// A chat preview never gets the words of the letter. After withdrawal
// even the sender and the kind of link must disappear from the preview.
export async function generateMetadata({ params }: At): Promise<Metadata> {
  const { code } = await params, it = await found(code)
  const privacy = { robots: { index: false, follow: false }, referrer: 'no-referrer' } as const
  if (!it || it.gone) return { ...privacy, title: 'Kakite', description: 'This link is unavailable.' }
  const title = (it.from ?? 'Somebody') + ' sent you this, signed'
  return { ...privacy, metadataBase: new URL(env.address), title, description: ABOUT, openGraph: { title, description: ABOUT, images: ['/s/' + code + '/preview'] }, twitter: { card: 'summary_large_image' } }
}

export default async function Page({ params }: At) {
  const { code } = await params, it = await found(code)
  if (!it || it.gone) return <main className="kakite-desk guest-page">
    <section className="guest-unavailable">
      <GuestHeadline>{it ? 'This isn’t here any more.' : 'This link doesn’t open anything.'}</GuestHeadline>
      <p>{it ? 'Whoever sent it to you has deleted it.' : 'Check the link in the chat or ask for a new one.'}</p>
    </section>
    <GuestFoot />
  </main>
  return <Watch key={code} code={code} {...it} />
}
