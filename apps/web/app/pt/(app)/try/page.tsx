import { DeskScreen } from '@app/ui/signing/desk-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'sign')

export default function PortugueseSignPage() {
  return <DeskScreen language="pt" />
}
