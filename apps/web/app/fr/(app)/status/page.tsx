import { RunningScreen } from '@app/ui/running/running-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'status')

export default function FrenchStatusPage() {
  return <RunningScreen language="fr" />
}
