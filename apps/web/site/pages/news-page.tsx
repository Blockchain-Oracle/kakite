import type { Language } from '@app/core/i18n'
import { MAC_RELEASE } from '@app/core/constants/mac-release'
import { RELEASES } from './news'
import { NewsList } from './news-list'
import { dayIn, PageFrame, WRAP } from './page-frame'
import { siteWords } from './words'

/** Nothing is news before people can have it. */
const isOut = ({ on }: { on: string }) => on !== 'mac' || MAC_RELEASE !== undefined

export function NewsPage({ language }: { language: Language }) {
  const { news } = siteWords(language)
  const { title, all, web, mac } = news
  return (
    <PageFrame language={language} page="news">
      <div className={WRAP}>
        <NewsList releases={RELEASES.map(({ id, on }) => ({ id, day: dayIn(language, on), ...news.list[id], items: news.list[id].items.filter(isOut) }))} words={{ title, all, web, mac }} />
      </div>
    </PageFrame>
  )
}
