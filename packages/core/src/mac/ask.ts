// How our screens talk to the Mac they're on. There's nothing here on a web page.
import type { Bridge, News, RequestName, Requests } from './contract'

const bridge = () => {
  const { mac } = globalThis as { mac?: Bridge }
  if (!mac) throw new Error('not in the Mac app')
  return mac
}

type Input<Name extends RequestName> = Requests[Name]['ask'] extends null ? [] : [input: Requests[Name]['ask']]

export const askMac = <Name extends RequestName>(name: Name, ...[input]: Input<Name>) => bridge().ask(name, input ?? null) as Promise<Requests[Name]['answer']>

export const hearMac = <Name extends keyof News>(name: Name, listener: (news: News[Name]) => void) => bridge().listen(name, (news) => listener(news as News[Name]))
