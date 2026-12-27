import { CallsScreen } from '@app/ui/calls/calls-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'calls')

export default function EnglishCallsPage() {
  return <CallsScreen language="en" />
}
