import { join } from 'node:path'
export const preload = join(import.meta.dirname, '../preload/index.cjs')
