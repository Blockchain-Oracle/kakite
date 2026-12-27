import { RunningScreen } from '@app/ui/running/running-screen'
import { placeMetadata } from '@/site/place-metadata'

export const metadata = placeMetadata('pt', 'status')

export default function PortugueseStatusPage() {
  return <RunningScreen language="pt" />
}
