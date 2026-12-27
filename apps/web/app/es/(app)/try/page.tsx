import { DeskScreen } from '@app/ui/signing/desk-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'sign')

export default function SpanishSignPage() {
  return <DeskScreen language="es" />
}
