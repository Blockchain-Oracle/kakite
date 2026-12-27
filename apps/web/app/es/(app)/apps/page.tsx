import { AppsScreen } from '@app/ui/connected/apps-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('es', 'apps')

export default function SpanishAppsPage() {
  return <AppsScreen language="es" />
}
