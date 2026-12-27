import { ReadScreen } from '@app/ui/reading/read-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'read')

export default function PortugueseReadPage() {
  return <ReadScreen language="pt" />
}
