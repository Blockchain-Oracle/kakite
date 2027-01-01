// Apps that have a page of their own in a browser. There "Open Discord" is a link they press, because a page can't open anything by itself.
import { introName, sites } from '../now/offers.ts'
import type { AppRef } from './reach.ts'

export const WITH_A_PAGE: AppRef[] = Object.entries(sites)
  .filter(([, app], i, all) => all.findIndex(([, one]) => one === app) === i)
  .map(([host, app]) => ({ id: app, name: introName(app), site: `https://${host}` }))
