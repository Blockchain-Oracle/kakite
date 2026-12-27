import { VideosScreen } from '@app/ui/videos/videos-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'videos')

export default function EnglishVideosPage() {
  return <VideosScreen language="en" />
}
