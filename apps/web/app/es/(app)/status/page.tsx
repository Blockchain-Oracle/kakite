import { RunningScreen } from '@app/ui/running/running-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'status')

export default function SpanishStatusPage() {
  return <RunningScreen language="es" />
}
