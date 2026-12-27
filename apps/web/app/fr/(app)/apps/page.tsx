import { AppsScreen } from '@app/ui/connected/apps-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('fr', 'apps')

export default function FrenchAppsPage() {
  return <AppsScreen language="fr" />
}
