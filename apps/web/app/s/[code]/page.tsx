import { behind } from '@kakite/server/shared'
import { env } from '@kakite/server/env'
import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'
import { Out } from '../../out.tsx'
import { Watch } from './watch.tsx'

type At = { params: Promise<{ code: string }> }
const found = cache(behind)
const ABOUT = 'Somebody signs it, with the words beside it. You need no account.'

/** What a chat shows of the link. None of the words are in it: that would tell them to every app it goes through. */
export async function generateMetadata({ params }: At): Promise<Metadata> {
  const it = await found((await params).code), title = !it ? 'Kakite' : it.gone ? 'This was taken back' : `${it.from ?? 'Somebody'} had something signed for you`
  return { metadataBase: new URL(env.address), title, description: ABOUT, robots: { index: false, follow: false }, referrer: 'no-referrer', openGraph: { title, description: ABOUT, images: ['/signer/link.jpg'] }, twitter: { card: 'summary_large_image' } }
}

const about = <p className="gap"><Link className="btn big" href="/">What is Kakite?</Link></p>
export default async function Page({ params }: At) {
  const { code } = await params, it = await found(code)
  if (!it) return <Out><h1>This link doesn’t open anything.</h1>{about}</Out>
  if (it.gone) return <Out><h1>{it.from ?? 'Whoever sent this'} took it back.</h1>{about}</Out>
  return <Watch code={code} {...it} />
}
