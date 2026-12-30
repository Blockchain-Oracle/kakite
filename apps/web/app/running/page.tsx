import { runsKakite, whoIs } from '@kakite/server/people'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { auth } from '@/server/auth.ts'
import { Running } from './running.tsx'
import './running.css'

export const metadata: Metadata = { title: 'Running Kakite', robots: { index: false } }

export default async function Page() {
  if (!(await runsKakite(await whoIs(auth(), await headers())))) notFound()
  return <Running />
}
