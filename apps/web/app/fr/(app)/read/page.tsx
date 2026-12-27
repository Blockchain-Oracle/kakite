import { ReadScreen } from '@app/ui/reading/read-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'read')

export default function FrenchReadPage() {
  return <ReadScreen language="fr" />
}
