// "I can’t order a taxi. I can open Uber." What it offers there is something to press. Read from its own sentence, so the brain needs no word more for it.
import { WITH_A_PAGE } from './sites.ts'

const OFFERS =
  /(?:^|[.!?]\s+)I can open (\p{Lu}[\p{L}\p{N}&’'-]*(?: \p{Lu}[\p{L}\p{N}&’'-]*){0,2})(?: for you| instead)?[.!]/u
const bare = (name: string) => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '')
const isOf = (name: string) => (page: string) => {
  try {
    const { protocol, hostname } = new URL(page)
    return protocol === 'https:' && hostname.split('.').slice(0, -1).includes(name)
  } catch {
    return false
  }
}

/** `page`: its own, from what it read for the answer, or one everybody knows. Never one that only mentions it. */
export function canOpen(says: string | undefined, pages: readonly string[] = []) {
  const name = says && OFFERS.exec(says)?.[1]
  if (!name) return undefined
  const page = pages.find(isOf(bare(name))) ?? WITH_A_PAGE.find((one) => bare(one.name) === bare(name))?.site
  return { name, ...(page && { page }) }
}
