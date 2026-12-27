import type { CallTrouble } from '../calls/desk'
import type { Language } from '../i18n/index.ts'
import type { Trouble } from '../signing/turn'
import { sitePath } from '../constants/site.ts'

/** The answers for when something goes wrong, in the order the help page shows them. Each has its own address there. */
export const HELP_FIXES = ['camera', 'no-camera', 'camera-busy', 'browser', 'nothing-seen', 'misread', 'clip', 'used', 'waiting', 'sound', 'microphone', 'mac-writes'] as const
export type HelpFix = (typeof HELP_FIXES)[number]

/** Which answer goes with what just went wrong. Only where there's more to say than the message itself. */
export const SIGNING_HELP: Partial<Record<Trouble, HelpFix>> = {
  'camera-refused': 'camera',
  'camera-none': 'no-camera',
  'camera-busy': 'camera-busy',
  'cannot-film': 'browser',
  'nothing-seen': 'nothing-seen',
  'your-day-used': 'used',
  busy: 'waiting',
  'bad-video': 'clip',
}
export const CALL_HELP: Partial<Record<CallTrouble, HelpFix>> = { 'no-sound-shared': 'sound', refused: 'microphone', 'your-day-used': 'used' }

export const helpPath = (language: Language, fix: HelpFix) => `${sitePath(language, 'help')}#${fix}`
