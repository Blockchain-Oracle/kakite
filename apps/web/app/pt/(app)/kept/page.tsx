import { KeptScreen } from '@app/ui/kept/kept-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'kept')

export default function PortugueseKeptPage() {
  return <KeptScreen language="pt" />
}
