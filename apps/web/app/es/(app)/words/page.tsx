import { MineScreen } from '@app/ui/mine/mine-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'mine')

export default function SpanishWordsPage() {
  return <MineScreen language="es" />
}
