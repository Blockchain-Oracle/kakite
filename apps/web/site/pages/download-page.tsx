import { ArrowRight, Download } from 'lucide-react'
import Link from 'next/link'
import { MAC_RELEASE } from '@app/core/constants/mac-release'
import { MAC_DOWNLOADS } from '@app/core/constants/origins'
import { type Language, tryPath } from '@app/core/i18n'
import { buttonLook } from '@app/ui/components/button'
import { landingWords } from '../landing/words'
import { DropDown } from './drop-down'
import { dayIn, PageFrame, WRAP } from './page-frame'
import { siteWords } from './words'

export function DownloadPage({ language }: { language: Language }) {
  const { download: words } = siteWords(language)
  const { hero, mac } = landingWords(language)
  return (
    <PageFrame language={language} page="download">
      <DropDown
        signer={hero.signer}
        reply={`${mac.reply} ${mac.to} Sam`}
        keys={['⌥ Option', mac.space]}
        press={words.try}
        again={words.again}
        below={
          MAC_RELEASE ? (
            <div className="mt-9">
              <div className="flex flex-wrap gap-3">
                {(['arm64', 'x64'] as const).map((chip) => (
                  <a key={chip} href={`/mac/${MAC_DOWNLOADS[chip]}`} download className={`${chip === 'arm64' ? buttonLook.primary : buttonLook.quiet} min-h-14`}>
                    <Download aria-hidden className="size-5" /> {chip === 'arm64' ? `${words.get}: ${words.chips.arm64}` : words.chips.x64}
                  </a>
                ))}
              </div>
              <p className="mt-5 max-w-[34rem] text-body text-pretty">{words.which}</p>
              <p className="mt-1 text-body text-ink-quiet">
                {words.file(MAC_RELEASE.version, MAC_RELEASE.megabytes, dayIn(language, MAC_RELEASE.on))} {words.needs}
              </p>
            </div>
          ) : (
            <div className="mt-9">
              <Link href={tryPath(language)} className={`${buttonLook.primary} min-h-14`}>
                {words.open} <ArrowRight aria-hidden className="size-5" />
              </Link>
            </div>
          )
        }
      >
        <h1 className="text-section font-[640]">{words.title}</h1>
        {!MAC_RELEASE && <p className="mt-4 max-w-[26em] text-reading font-semibold text-pretty">{words.soon}</p>}
        <p className="mt-4 max-w-[24em] text-lead text-pretty">{words.lead}</p>
      </DropDown>
      <section className={`${WRAP} mt-24 lg:mt-32`}>
        <h2 className="mb-10 max-w-[14em] text-section font-[640] text-balance">{words.adds.title}</h2>
        <ul className="adds">
          {words.adds.list.map(({ name, body }) => (
            <li key={name}>
              <h3 className="text-card font-semibold">{name}</h3>
              <p className="mt-1.5 max-w-[34rem] text-reading text-pretty text-ink-quiet">{body}</p>
            </li>
          ))}
        </ul>
      </section>
      {MAC_RELEASE && (
        <section className={`${WRAP} mt-24 lg:mt-32`}>
          <h2 className="mb-10 text-section font-[640]">{words.steps.title}</h2>
          <ol className="grid gap-8 lg:grid-cols-3 lg:gap-[5%]">
            {words.steps.list.map(({ name, body }, i) => (
              <li key={name} className="border-t-3 border-ink pt-5">
                <h3 className="text-card font-semibold">
                  {i + 1}. {name}
                </h3>
                <p className="mt-2 text-reading text-pretty text-ink-quiet">{body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-9 text-body text-ink-quiet">{words.remove}</p>
        </section>
      )}
    </PageFrame>
  )
}
