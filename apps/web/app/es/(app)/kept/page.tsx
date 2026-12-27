import { KeptScreen } from '@app/ui/kept/kept-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'kept')

export default function SpanishKeptPage() {
  return <KeptScreen language="es" />
}
