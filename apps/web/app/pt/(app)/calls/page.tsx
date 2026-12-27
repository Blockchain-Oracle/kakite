import { CallsScreen } from '@app/ui/calls/calls-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'calls')

export default function PortugueseCallsPage() {
  return <CallsScreen language="pt" />
}
