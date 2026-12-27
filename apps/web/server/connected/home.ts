// The address people reach us at, for coming back from another company's sign-in. Never taken from what a request says it is,
// except on this computer.
import 'server-only'
import { SERVER } from '@app/core/constants/origins'

const HERE = /^(?:localhost|127\.0\.0\.1)(?::\d{2,5})?$/

export function homeOf(request: Request) {
  const host = request.headers.get('host') ?? ''
  return HERE.test(host) ? `http://${host}` : SERVER
}
