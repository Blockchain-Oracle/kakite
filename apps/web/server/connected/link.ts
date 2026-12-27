// Where what was just done can be seen, if the app says so.
import { isInside } from './values.ts'

/** What apps call the page of the thing itself, the surest first. */
const NAMES = ['htmlLink', 'html_link', 'html_url', 'permalink', 'webViewLink', 'webUrl', 'web_url', 'display_url', 'shortUrl', 'url', 'link']
const DEEP = 4

/** calendar.google.com and www.google.com are both google.com, and one.co.uk isn't two.co.uk. */
const ownerOf = (address: string) => {
  const parts = new URL(address).host.split('.')
  const isShared = parts.length > 2 && (parts.at(-1)?.length ?? 0) === 2 && (parts.at(-2)?.length ?? 0) <= 3
  return parts.slice(isShared ? -3 : -2).join('.')
}

/** `site`: where the app lives. An answer holds other people's words too, so a link to anywhere else isn't shown as the app's. */
export function linkIn(answer: unknown, site: string | undefined, depth = 0): string | undefined {
  if (!site || depth > DEEP || (!isInside(answer) && !Array.isArray(answer))) return undefined
  if (isInside(answer)) for (const name of NAMES) {
    const link = answer[name]
    if (typeof link === 'string' && URL.canParse(link) && new URL(link).protocol === 'https:' && !new URL(link).host.startsWith('api.') && ownerOf(link) === ownerOf(site)) return link
  }
  for (const inside of Object.values(answer)) {
    const link = linkIn(inside, site, depth + 1)
    if (link) return link
  }
  return undefined
}
