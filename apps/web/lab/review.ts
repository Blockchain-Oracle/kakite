import type { SentenceAct } from '@app/ui/signing/sentence'

const nothing = () => {}
/** Everything a sentence can be asked to do, doing nothing. */
export const review: SentenceAct = {
  show: nothing, writeIn: nothing, translateAgain: nothing, openShortcut: nothing, teach: nothing, reportMisread: () => Promise.resolve(),
  edit: nothing, revert: nothing, pickSecond: nothing, keepFirst: nothing, checkAgain: nothing, writeInstead: nothing, changePlan: nothing, answer: nothing, done: nothing, lookAgain: nothing, lookOnTheWeb: nothing, askAgain: nothing, signIt: nothing,
}
