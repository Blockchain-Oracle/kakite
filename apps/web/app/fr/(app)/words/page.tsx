import { MineScreen } from '@app/ui/mine/mine-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'mine')

export default function FrenchWordsPage() {
  return <MineScreen language="fr" />
}
