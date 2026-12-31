// Kinds of columns that many tables have.
import { bigint, customType, timestamp } from 'drizzle-orm/pg-core'

export const when = (name: string) => timestamp(name, { withTimezone: true })
export const now = (name: string) => when(name).notNull().defaultNow()
export const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' })
export const count = (name: string) => bigint(name, { mode: 'number' }).notNull().default(0)
