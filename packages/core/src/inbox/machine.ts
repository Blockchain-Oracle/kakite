// Did a person write this? An email says it itself: whoever sends to many has to put a way out of the list into it, and a program says that it is one.
// The same signs in all of them: BuilderIO/agent-native, Hive and oh-my-claudecode. Ours are only looked at on our server, and the page hears yes or no.

/** Said in the email itself. Names are small here, as they come in every way. */
const ONLY_MACHINES = ['list-unsubscribe', 'list-id', 'feedback-id', 'x-auto-response-suppress', 'x-autoreply'],
  TO_MANY = /^(?:bulk|list|junk|auto_reply)$/i,
  /** Gmail's own drawers. What people write lies in none of them. */
  DRAWERS = new Set(['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_UPDATES', 'CATEGORY_FORUMS', 'SPAM'])
/** Nobody reads these, and nobody writes from them. The whole part before the @, or a part of it between two signs. */
const NOBODY =
  /(?:^|[._+-])(?:no-?reply|do-?not-?reply|donotreply|notifications?|notify|alerts?|mailer(?:-daemon)?|bounces?|postmaster|newsletters?|news|digest|offers|deals|promo(?:tion)?s?|marketing|reminders?|receipts?|invoices?|auto-?confirm|shipment-tracking|order-update|account-update|calendar-notification)(?:$|[._+-])/i

type Said = { address?: string | undefined; headers?: Record<string, string>; labels?: readonly string[] }
export function isMachine({ address = '', headers = {}, labels = [] }: Said) {
  const auto = headers['auto-submitted']
  return (
    ONLY_MACHINES.some((name) => name in headers) ||
    TO_MANY.test(headers.precedence?.trim() ?? '') ||
    (auto !== undefined && !/^no\b/i.test(auto.trim())) ||
    labels.some((label) => DRAWERS.has(label)) ||
    NOBODY.test(address.split('@')[0] ?? '')
  )
}
