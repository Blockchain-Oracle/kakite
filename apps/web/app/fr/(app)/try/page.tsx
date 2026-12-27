import { DeskScreen } from '@app/ui/signing/desk-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'sign')

export default function FrenchSignPage() {
  return <DeskScreen language="fr" />
}
