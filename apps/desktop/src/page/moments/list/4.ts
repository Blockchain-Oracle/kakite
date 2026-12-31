// Home.
import type { Moments } from '../moment.ts'

export default {
  nothing: { facts: { cards: [], jobs: [], things: [] } },
  first: { facts: { cards: [], jobs: [], things: [], apps: [] } },
  offline: { facts: { offline: true } },
} satisfies Moments
