import type { Metadata } from 'next'
import { DocsBody, DocsPage, MarkdownCopyButton, ViewOptionsPopover } from 'fumadocs-ui/layouts/notebook/page'
import { notFound } from 'next/navigation'
import { DOCS } from '@app/core/constants/site'
import { parts } from '@/docs/parts'
import { source } from '@/docs/source'

type Props = { params: Promise<{ slug?: string[] }> }

const pageAt = async ({ params }: Props) => source.getPage((await params).slug) ?? notFound()

/** Every page is made ahead of time, so there's nothing to show while it loads. */
export const instant = false
export const generateStaticParams = () => source.generateParams()

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { data } = await pageAt(props)
  return { title: data.title, description: data.description }
}

export default async function Page(props: Props) {
  const { data, url } = await pageAt(props)
  const { body: Body, toc } = await data.load()
  const text = url === DOCS ? `${DOCS}.md` : `${url}.md`
  return (
    <DocsPage toc={toc} breadcrumb={{ enabled: false }}>
      <header>
        {/* The name isn't cut at its hyphen. */}
        <h1 className="docs-title">{data.title.replace('Sign-Speak', 'Sign\u2011Speak')}</h1>
        <p className="docs-lead">{data.description}</p>
        <div className="docs-tools mt-6 flex flex-wrap gap-2">
          <MarkdownCopyButton markdownUrl={text} />
          <ViewOptionsPopover markdownUrl={text} />
        </div>
      </header>
      <DocsBody>
        <Body components={parts} />
      </DocsBody>
    </DocsPage>
  )
}
