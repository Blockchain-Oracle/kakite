import { CallsScreen } from '@app/ui/calls/calls-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'calls')

export default function SpanishCallsPage() {
  return <CallsScreen language="es" />
}
