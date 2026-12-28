// How somebody likes Kakite to be. It's theirs and not the device's: the same on their phone and their computer.
import { z } from 'zod'

/** How much it tidies. With "nothing", your words stay as they were read. */
export const Tidy = z.enum(['nothing', 'little', 'lot'])
export type Tidy = z.infer<typeof Tidy>

export const Ways = z.strictObject({ tidy: Tidy })
export type Ways = z.infer<typeof Ways>
export const USUAL_WAYS: Ways = { tidy: 'little' }
/** What somebody changed. A piece that adds a way adds it above. */
export const SomeWays = Ways.partial()
export type SomeWays = z.infer<typeof SomeWays>
