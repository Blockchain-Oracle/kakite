// "Check my Gmail." It looks, and shows them what people wrote. Nobody has to think about it, so it's there in a second or two.
import { z } from 'zod'
import { ASKS, INBOXES } from '../inbox/thread.ts'
import type { Deed } from './deed.ts'

export const INBOX = {
  inbox: {
    by: 'apps',
    byRule: true,
    says: 'Check your email',
    tells: 'Show them what people wrote to them and they haven’t read.',
    takes: z.strictObject({
      asks: z.enum(ASKS),
      /** Their accounts. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.enum(INBOXES)]),
    }),
    said: [
      { words: ['check [in] my {in:inbox}'], with: { asks: 'new' } },
      {
        words: [
          '(check|read|go through) [in] {in:inbox}',
          'look (in|into|at|through) {in:inbox}',
          'show me [whats [new] in] {in:inbox}',
          'read me {in:inbox}',
          '(check|see|look) (if|whether) (i have|i got|there is|there are) {in:inbox}',
          '(do i have|have i got|did i get|are there|is there|got) {in:inbox}',
          '[is there] (anything|something) new in {in:inbox}',
          'whats [new] in {in:inbox}',
          '(any|new|any new|my new|my unread|unread) {in:inbox}',
          'who [has] (wrote|written|emailed|mailed) [to] {in:inbox}',
          '(did|has) (anyone|anybody|someone|somebody) (write|written|email|emailed|mail|mailed) [to] {in:inbox}',
        ],
        with: { asks: 'new' },
        noVerb: true,
      },
    ],
  },
} as const satisfies Record<string, Deed>
