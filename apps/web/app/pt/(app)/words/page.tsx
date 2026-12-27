import { MineScreen } from '@app/ui/mine/mine-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'mine')

export default function PortugueseWordsPage() {
  return <MineScreen language="pt" />
}
