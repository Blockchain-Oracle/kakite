import { AppsScreen } from '@app/ui/connected/apps-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('en', 'apps')

export default function EnglishAppsPage() {
  return <AppsScreen language="en" />
}
