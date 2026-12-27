import { TELL_US } from '@app/core/constants/site'
import type { Language } from '@app/core/i18n'
import { buttonLook } from '@app/ui/components/button'
import { HelpFinder } from './help-finder'
import { helpItems } from './help-items'
import { HowToSit } from './how-to-sit'
import { PageFrame, WRAP } from './page-frame'
import { siteWords } from './words'

export function HelpPage({ language }: { language: Language }) {
  const words = siteWords(language)
  const { title, search, clear, none, noneFix, open, groups, found, read, still, write, sign, signed } = words.help
  const items = helpItems(language)
  const counts = Array.from({ length: items.fix.length + items.do.length + 1 }, (_, many) => found(many))
  return (
    <PageFrame language={language} page="help">
      <HelpFinder items={items} language={language} words={{ title, search, clear, none, noneFix, open, groups, sign, signed }} counts={counts}>
        <section className={`${WRAP} mt-24 lg:mt-32`}>
          <h2 className="mb-9 text-section font-[640]">{groups.read}</h2>
          <HowToSit words={read} signed={words.signed} />
        </section>
      </HelpFinder>
      <p className={`${WRAP} mt-20 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 text-title font-semibold lg:mt-28`}>
        {still}
        <a href={TELL_US} target="_blank" rel="noreferrer" className={`${buttonLook.quiet} tracking-normal`}>
          {write}
        </a>
      </p>
    </PageFrame>
  )
}
