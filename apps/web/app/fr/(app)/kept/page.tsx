import { KeptScreen } from '@app/ui/kept/kept-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'kept')

export default function FrenchKeptPage() {
  return <KeptScreen language="fr" />
}
