/** What a phone hands over with a share. On Android a link comes in `text`, and a page's name in `title`. */
export type SharedText = { title?: string; text?: string; url?: string }

const LINK = /https?:\/\/\S+/i
/** Chrome shares words picked on a page as the words in quotes, then the page's address on its own line. */
const QUOTED = /^["“]([\s\S]+)["”]\s*\n\s*https?:\/\/\S+\s*$/i
const bare = (text: string) => text.replace(new RegExp(LINK, 'gi'), ' ').replace(/\s+/g, ' ').trim()

/** The words to read in what was shared. A page's name and address aren't words to read: then it was only a link. */
export function wordsIn({ title = '', text = '', url = '' }: SharedText): { words: string; isOnlyLink: boolean } {
  const given = text.trim()
  const words = QUOTED.exec(given)?.[1]?.trim() ?? given
  const said = bare(words)
  const hasLink = url.trim() !== '' || LINK.test(given)
  if (/\p{L}/u.test(said) && !(hasLink && said === bare(title))) return { words, isOnlyLink: false }
  return hasLink ? { words: '', isOnlyLink: true } : { words: title.trim(), isOnlyLink: false }
}
