import { defineDocs } from 'fumadocs-mdx/macro'
import { llms, loader } from 'fumadocs-core/source'
import { DOCS } from '@app/core/constants/site'

const docs = defineDocs({ dir: 'content/docs' })

export const source = loader(docs.toFumadocsSource(), { baseUrl: DOCS })

/** The same pages as plain text, for anyone who reads with an AI. */
export const asText = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})\n\n${page.data.description ?? ''}\n\n${await page.data.getText('processed')}`,
})
