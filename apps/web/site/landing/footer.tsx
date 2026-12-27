import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { pathTo } from '@app/core/constants/jobs'
import { DOCS, type AnyPage, samePageIn, sitePath } from '@app/core/constants/site'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { homePath, type Language, LANGUAGE_NAMES, LANGUAGES, LOCALES } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'
import { buttonLook } from '@app/ui/components/button'
import { FLAG } from './flags'
import type { LandingWords } from './words'

type FooterProps = { words: LandingWords; tryHref: string; language: Language; page?: AnyPage | undefined }

/** The way out of the page: start, or find what you came for. */
export function Footer({ words, tryHref, language, page }: FooterProps) {
  const { nav, closing } = words
  const home = homePath(language)
  const { titles } = frameWords(language)
  return (
    <footer className="footer">
      <div className="footer-inside">
        <div className="footer-ask">
          <h2 className="text-section font-[640]">{closing.title}</h2>
          <Link href={tryHref} className={`${buttonLook.primary} min-h-14 text-[1.125rem]`}>
            {words.start} <ArrowRight aria-hidden className="size-5" />
          </Link>
        </div>
        <div className="footer-middle">
          <p>{closing.credits}</p>
          <nav aria-label={closing.label}>
            <div>
              <h3>{nav.what}</h3>
              <ul>
                <li><Link href={tryHref}>{nav.jobs.sign.title}</Link></li>
                <li><Link href={pathTo(language, 'read')}>{nav.jobs.read.title}</Link></li>
                <li><Link href={pathTo(language, 'videos')}>{nav.jobs.videos.title}</Link></li>
                <li><Link href={pathTo(language, 'calls')}>{nav.jobs.calls.title}</Link></li>
                <li><Link href={sitePath(language, 'download')}>{closing.app}</Link></li>
              </ul>
            </div>
            <div>
              <h3>{closing.help}</h3>
              <ul>
                <li><Link href={sitePath(language, 'help')}>{closing.guides}</Link></li>
                <li><Link href={pathTo(language, 'status')}>{titles.status}</Link></li>
                <li><a href={`${home}#questions`}>{nav.questions}</a></li>
                <li><a href={`${home}#places`}>{closing.places}</a></li>
              </ul>
            </div>
            <div>
              <h3>{closing.about}</h3>
              <ul>
                <li><Link href={sitePath(language, 'news')}>{closing.news}</Link></li>
                <li><a href={DOCS} hrefLang="en">{closing.how}</a></li>
                <li><Link href={sitePath(language, 'privacy')}>{closing.ours}</Link></li>
                <li><Link href={sitePath(language, 'terms')}>{closing.terms}</Link></li>
                <li><Link href={sitePath(language, 'accessibility')}>{closing.access}</Link></li>
                <li><Link href={sitePath(language, 'credits')}>{closing.credit}</Link></li>
              </ul>
            </div>
            <div>
              <h3>{nav.language}</h3>
              <ul>
                {LANGUAGES.map((id) => (
                  <li key={id}>
                    <a href={samePageIn(id, page)} lang={LOCALES[id]} hrefLang={LOCALES[id]} aria-current={id === language ? 'page' : undefined}>
                      <img src={FLAG[id]} alt="" width={22} height={22} loading="lazy" /> {LANGUAGE_NAMES[id]}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>
        <p aria-hidden className="footer-name">{PRODUCT_NAME}</p>
      </div>
    </footer>
  )
}
