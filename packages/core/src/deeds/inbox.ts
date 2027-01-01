// "Check my Gmail." It looks, and shows them what people wrote. Nobody has to think about it, so it's there in a second or two.
import { z } from 'zod'
import { CALENDARS } from '../day/event.ts'
import { ASKS, INBOXES } from '../inbox/thread.ts'
import type { Deed } from './deed.ts'

export const INBOX = {
  inbox: {
    by: 'apps',
    byRule: true,
    says: 'Check your email',
    tells:
      'Show them what people wrote to them and they haven’t read, who still waits for an answer of theirs, also to an invitation, or who never answered them.',
    takes: z.strictObject({
      asks: z.enum(ASKS),
      /** Their accounts. Or the app they'd have to connect first. */
      in: z.union([z.array(z.uuid()).min(1), z.enum([...INBOXES, ...CALENDARS])]),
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
      {
        words: [
          '(whos|who is|who are|is anyone|is anybody|is someone|is somebody|anyone|anybody) [still] waiting (for|on) {in:waits}',
          '(show me|tell me) whos [still] waiting (for|on) {in:waits}',
        ],
        with: { asks: 'waits' },
        noVerb: true,
      },
      {
        words: [
          '(who|whom) (do|did|should|must) i [still] [(have|need) to] (answer|reply to|write back to|get back to|write back|get back)',
          '(what|which emails|which messages) (do|should|must) i [still] [(have|need) to] (answer|reply to)',
          // “For me” at the end is taken off everywhere, as in “Open Slack for me”.
          '[(show me|tell me)] (whos|who is|is anyone|is anybody|is someone|is somebody|anyone|anybody) [still] waiting [for (an answer|a reply|my answer|my reply)] [from me]',
        ],
        with: { asks: 'waits' },
        fills: { 'in:waits': 'me' },
        noVerb: true,
      },
      {
        words: [
          '(do i have|have i got|did i get|are there|is there|got) [(any|an|some)] [(new|open)] (invitations|invitation|invites|invite)',
          '[(show me|check|see|whats in)] [(any|my)] [(new|open)] (invitations|invites)',
          '(who|whos|who has|did anyone|did anybody|did someone|did somebody|has anyone|has anybody) (invited|invite|inviting) me [to (something|anything)]',
          'what (am i|was i|have i been) invited to',
          '(which|what) invitations (havent i|have i not|didnt i) [yet] (answered|answer) [yet]',
        ],
        with: { asks: 'waits' },
        fills: { 'in:calendar': 'my calendar' },
        noVerb: true,
      },
      {
        words: [
          'who [has|have] never (answered|replied|replied to|responded to|wrote back to|written back to|got back to) {in:inbox}',
          'who (hasnt|has not|havent|have not|didnt|did not|never) [yet] (answered|answer|replied to|reply to|responded to|respond to|written back to|write back to|gotten back to|got back to|get back to) {in:inbox} [yet]',
          'who [still] owes {in:inbox} (an answer|a reply)',
        ],
        with: { asks: 'never' },
        noVerb: true,
      },
      {
        words: [
          '(who|whom) am i [still] waiting for',
          'what am i [still] waiting for an answer to',
          '(who|which emails|which messages) (hasnt|havent|has not|have not|were never|was never) [been] (answered|replied) [yet]',
        ],
        with: { asks: 'never' },
        fills: { 'in:inbox': 'me' },
        noVerb: true,
      },
    ],
  },
} as const satisfies Record<string, Deed>
