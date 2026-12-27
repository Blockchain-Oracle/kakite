import { ReadScreen } from '@app/ui/reading/read-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'read')

export default function EnglishReadPage() {
  return <ReadScreen language="en" />
}
