import type { RewriteView } from '@app/ui/hooks/use-rewrite'

const from = 'Hi Marta,\n\nI am writing to let you know that I will unfortunately not be able to be at home on Tuesday at 2, because I have to work until five. Would it be possible for you to check the taps on Thursday instead?\n\nThank you very much,\nAda'
const start: RewriteView = { from, text: from, asked: '', isChanged: false, isSame: false }
const changed = (text: string, more: Partial<RewriteView> = {}): RewriteView => ({ ...start, text, isChanged: true, ...more })

/** One text at every point of being changed. */
export const REWRITES = {
  first: start,
  working: { ...start, working: 'shorter' },
  shorter: changed('Hi Marta,\n\nI can’t be home on Tuesday at 2, because I work until five. Could you check the taps on Thursday instead?\n\nThank you,\nAda', { how: 'shorter' }),
  signed: changed(from.replace('Thursday', 'Friday'), { how: { signed: 'Say Friday, not Thursday.' }, signed: 'Say Friday, not Thursday.', asked: 'Say Friday, not Thursday.' }),
  lost: changed('Hi Marta,\n\nI can’t be home on Tuesday, because I work until five. Could you check the taps another day?\n\nThank you,\nAda', { how: 'shorter' }),
  allNew: { ...changed('Please pay us now, as we agreed.', { how: 'simpler' }), from: 'Pursuant to our agreement, kindly remit payment forthwith.' },
  same: { ...start, isSame: true },
  offline: { ...start, trouble: 'offline' },
} satisfies Record<string, RewriteView>
