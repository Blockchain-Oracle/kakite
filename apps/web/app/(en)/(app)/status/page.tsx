import { RunningScreen } from '@app/ui/running/running-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'status')

export default function EnglishStatusPage() {
  return <RunningScreen language="en" />
}
