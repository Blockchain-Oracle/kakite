import { MineScreen } from '@app/ui/mine/mine-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'mine')

export default function EnglishWordsPage() {
  return <MineScreen language="en" />
}
