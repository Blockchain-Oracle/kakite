import { linkPreview } from '@kakite/core/link/message'
import { env } from '@kakite/server/env'
import { findTalk } from '@kakite/server/talk-link'
import { whereFrom } from '@kakite/server/where-from'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { cache } from 'react'
import { GuestNotice } from '../../guest.tsx'
import { Visit } from './visit.tsx'

type At = { params: Promise<{ code: string }> }
const found = cache(async (code: string) => findTalk(code, whereFrom((await headers()).get('x-forwarded-for'))))
const privacy = { robots: { index: false, follow: false }, referrer: 'no-referrer' } as const

export async function generateMetadata({ params }: At): Promise<Metadata> {
  const { code } = await params,
    it = await found(code)
  if (!it || it === 'wait' || it.isOver)
    return {
      ...privacy,
      title: it && it !== 'wait' ? 'This talk is over' : 'Kakite',
      description: 'This link is unavailable.',
    }
  const preview = linkPreview('talk', it.from)
  return {
    ...privacy,
    metadataBase: new URL(env.address),
    ...preview,
    openGraph: { ...preview, images: ['/t/' + code + '/preview'] },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function Page({ params }: At) {
  const { code } = await params,
    it = await found(code)
  if (it === 'wait')
    return <GuestNotice title="Too many wrong links came from where you are." why="Open yours again in an hour." />
  if (!it)
    return (
      <GuestNotice title="This link doesn’t open anything." why="Check the link in the chat or ask for a new one." />
    )
  if (it.isOver) return <GuestNotice title="This talk is over." why="Ask whoever sent it for a new link." />
  return <Visit key={code} code={code} from={it.from} />
}
