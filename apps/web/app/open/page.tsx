import { LOCK, LOOKS_LIKE_A_LOCK } from '@kakite/core/device/hand-over'
import type { Metadata } from 'next'
import { Open } from './open.tsx'

export const metadata: Metadata = { title: 'Open Kakite', robots: { index: false } }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const lock = (await searchParams)[LOCK]
  return <Open lock={typeof lock === 'string' && LOOKS_LIKE_A_LOCK.test(lock) ? lock : undefined} />
}
