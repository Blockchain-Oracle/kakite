import type { Metadata } from 'next'
import { PITCH } from '@app/core/constants/site'
import { linkCard } from '@/site/link-card'
import { TalkPage } from '@/site/judges/talk-page'

export const metadata: Metadata = {
  ...linkCard('demo'),
  title: 'Why we made Kakite',
  description: 'Six screens: who it’s for, what they do today, and what one key changes.',
  alternates: { canonical: PITCH },
}

export default function PitchPage() {
  return <TalkPage />
}
