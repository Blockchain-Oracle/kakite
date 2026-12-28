import type { Ways } from './ways.ts'

/** Who's here, and which ways in there are. Nobody is `null`: nothing was made yet, so nobody was asked. */
export type Person = { id: string; guest: boolean; name: string; email: string; worked: number; ways: Ways }
export type Me = { person: Person | null; ways: { google: boolean; apple: boolean }; runs: boolean }

/** `deleted`: whoever this device asked about has deleted everything, perhaps from another one. */
export type MeNow = Me & { deleted?: true }

/** Every change says who it's for. A page that's been open for a while can be wrong about who's signed in, and the cookie isn't. */
export const FOR = 'kakite-for'
