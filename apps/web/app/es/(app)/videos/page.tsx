import { VideosScreen } from '@app/ui/videos/videos-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'videos')

export default function SpanishVideosPage() {
  return <VideosScreen language="es" />
}
