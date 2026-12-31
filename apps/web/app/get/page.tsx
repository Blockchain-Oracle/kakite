import { newestMac } from '@kakite/server/mac-app'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Get } from './get.tsx'
import { whichFrom } from '@kakite/ui/engine/which-computer'

export const metadata: Metadata = { title: 'Get Kakite' }

export default async function Page() {
  const app = await newestMac()
  return <Get bytes={app?.bytes} first={whichFrom((await headers()).get('user-agent') ?? '')} />
}
