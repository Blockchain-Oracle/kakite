import { sharedTooEarly } from '@/site/app-manifest'

const answer = () => sharedTooEarly('fr')

export { answer as GET, answer as POST }
