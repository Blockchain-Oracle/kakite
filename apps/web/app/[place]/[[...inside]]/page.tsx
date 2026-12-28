import { isPlace } from '@kakite/core/places'
import { notFound } from 'next/navigation'
import { App } from './app.tsx'

export default async function Page({ params }: { params: Promise<{ place: string }> }) {
  if (!isPlace((await params).place)) notFound()
  return <App />
}
