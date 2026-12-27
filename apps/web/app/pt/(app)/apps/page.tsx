import { AppsScreen } from '@app/ui/connected/apps-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'apps')

export default function PortugueseAppsPage() {
  return <AppsScreen language="pt" />
}
