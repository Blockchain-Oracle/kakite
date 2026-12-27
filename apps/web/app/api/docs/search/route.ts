import { createFromSource } from 'fumadocs-core/search/server'
import { source } from '@/docs/source'

export const { GET } = createFromSource(source)
