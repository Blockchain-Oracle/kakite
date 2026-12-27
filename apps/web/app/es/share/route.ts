import { sharedTooEarly } from '@/site/app-manifest'

const answer = () => sharedTooEarly('es')

export { answer as GET, answer as POST }
