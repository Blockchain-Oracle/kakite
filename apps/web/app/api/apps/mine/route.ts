import { after } from 'next/server'
import { canConnect, cleanUp, connectedOf } from '@/server/connected/apps'
import { reply } from '@/server/reply'

export function GET(request: Request) {
  after(cleanUp)
  return reply(request, async ({ person }) => (canConnect() ? { can: true, on: await connectedOf(person) } : { can: false, on: [] }))
}
