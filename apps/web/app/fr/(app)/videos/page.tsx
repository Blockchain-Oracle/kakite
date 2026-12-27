import { VideosScreen } from '@app/ui/videos/videos-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'videos')

export default function FrenchVideosPage() {
  return <VideosScreen language="fr" />
}
