import { DeskScreen } from '@app/ui/signing/desk-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'sign')

export default function EnglishSignPage() {
  return <DeskScreen language="en" />
}
