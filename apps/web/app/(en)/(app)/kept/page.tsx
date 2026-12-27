import { KeptScreen } from '@app/ui/kept/kept-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'kept')

export default function EnglishKeptPage() {
  return <KeptScreen language="en" />
}
