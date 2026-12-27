import { VideosScreen } from '@app/ui/videos/videos-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'videos')

export default function PortugueseVideosPage() {
  return <VideosScreen language="pt" />
}
