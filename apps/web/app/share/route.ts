import { sharedTooEarly } from '@/site/app-manifest'

const answer = () => sharedTooEarly('en')

export { answer as GET, answer as POST }
