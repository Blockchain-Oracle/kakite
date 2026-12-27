import { CallsScreen } from '@app/ui/calls/calls-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'calls')

export default function FrenchCallsPage() {
  return <CallsScreen language="fr" />
}
