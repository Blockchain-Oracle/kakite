import { ReadScreen } from '@app/ui/reading/read-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'read')

export default function SpanishReadPage() {
  return <ReadScreen language="es" />
}
