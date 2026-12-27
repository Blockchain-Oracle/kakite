// Back from signing in to one of their apps. That happens in their browser, which is a stranger to our server.
// The browser hands us a ticket, and only this app, with its own pass, can turn it into a connection.
import { app, net } from 'electron'
import { finished } from '@app/core/connected/contract'
import { APP_ID } from '@app/core/constants/app-id'
import { openHome } from './home'
import { server } from './server'
import { tell } from './tell'

/** Our own address on this Mac. Only a ticket can come in by it. */
const TICKET = new RegExp(`^${RegExp.escape(APP_ID)}://apps/?#([\\w-]{20,80})$`)

async function finish(ticket: string) {
  await app.whenReady()
  const how = await net
    .fetch(`${server}/api/apps/finish`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ticket }), credentials: 'include' })
    .then(async (answer) => finished.parse(await answer.json()).how)
    .catch(() => 'connect-lost' as const)
  openHome('apps')
  tell('apps', how)
}

/** Has to be listening before the app is ready, or the address that started it is lost. */
export const listenForTickets = () =>
  app.on('open-url', (event, url) => {
    event.preventDefault()
    const ticket = url.match(TICKET)?.[1]
    if (ticket) void finish(ticket)
  })
