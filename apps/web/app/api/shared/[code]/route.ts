import { linkAvailable } from '@kakite/server/shared'
import { forAnyone } from '@/server/answer.ts'

// A previously opened page can check for withdrawal without retrieving
// the message, the name, or another paid film.
export const GET = forAnyone(async ({ at }) => ({ open: await linkAvailable(at.code!) }))
