import { env } from '@kakite/server/env'
import { findTalk } from '@kakite/server/talk-link'
import { whereFrom } from '@kakite/server/where-from'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { cache } from 'react'
import { Out } from '../../out.tsx'
import { Visit } from './visit.tsx'

type At = { params: Promise<{ code: string }> }
const found = cache(async (code: string) => findTalk(code, whereFrom((await headers()).get('x-forwarded-for'))))
const ABOUT = 'Open it, and just talk. You need no app and no account.'

/** What a chat shows of the link. */
export async function generateMetadata({ params }: At): Promise<Metadata> {
  const it = await found((await params).code), title = !it || it === 'wait' ? 'Kakite' : it.isOver ? 'This talk is over' : `${it.from ?? 'Somebody'} wants to talk with you`
  return { metadataBase: new URL(env.address), title, description: ABOUT, robots: { index: false, follow: false }, referrer: 'no-referrer', openGraph: { title, description: ABOUT, images: ['/signer/link.jpg'] }, twitter: { card: 'summary_large_image' } }
}

const about = <p className="gap"><Link className="btn big" href="/">What is Kakite?</Link></p>
export default async function Page({ params }: At) {
  const { code } = await params, it = await found(code)
  if (it === 'wait') return <Out><h1>Too many wrong links came from where you are.</h1><p className="fine">Open yours again in an hour.</p>{about}</Out>
  if (!it) return <Out><h1>This link doesn’t open anything.</h1>{about}</Out>
  if (it.isOver) return <Out><h1>This talk is over.</h1><p className="fine">Ask whoever sent it for a new link.</p>{about}</Out>
  return <Visit code={code} from={it.from} />
}
