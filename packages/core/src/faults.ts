// Everything that can go wrong, and the words people read for it. One home, so the same thing is always said the same way.
// Never "failed" when we don't know. Every line says what still works, or the way round.

import type { Service } from './limits.ts'

/** `of` is whose trouble it is, when it isn't ours. Whoever runs Kakite hears about it. */
type Said = { status: number; says: string; again: boolean; of?: Service }

export const FAULTS = {
  'no-internet': { status: 0, says: 'No internet. I’ll keep this until it’s back.', again: true },
  'cant-reach-us': {
    status: 0,
    says: 'I can’t reach Kakite right now. What you made is safe on this device.',
    again: true,
  },
  broke: { status: 500, says: 'Something broke on our side. What you made is safe.', again: true },
  'not-understood': {
    status: 400,
    says: 'This app is asking in a way I don’t know. Close it and open it again.',
    again: false,
  },
  'who-is-this': { status: 401, says: 'Sign in, and I’ll carry on with this.', again: false },
  'sign-in-first': { status: 403, says: 'Sign in, and I’ll carry on with this.', again: false },
  'somebody-else': { status: 409, says: 'Somebody else is signed in here now. Nothing was changed.', again: true },
  'only-on-this-page': {
    status: 0,
    says: 'This isn’t sent yet, and this device can’t keep it for me. Leave this page open until it is.',
    again: true,
  },
  'not-yours': { status: 404, says: 'I can’t find this. It may have been deleted.', again: false },
  'too-fast': { status: 429, says: 'That was a lot at once. Try again in a few minutes.', again: true },
  stopped: { status: 503, says: 'Not right now. This part is switched off for a moment. The rest works.', again: true },
  'your-day-used': {
    status: 429,
    says: 'That’s all for today. Typing still works, and so does the rest.',
    again: false,
  },
  'hours-used': { status: 429, says: 'Kakite has used up its signing time for now. Typing still works.', again: false },
  'places-taken': { status: 503, says: 'Signing is a little behind right now.', again: true },
  'sign-speak-down': { status: 502, says: 'Sign-Speak isn’t answering. It isn’t you.', again: true, of: 'sign-speak' },
  'openai-down': {
    status: 502,
    says: 'I can’t think right now. It isn’t you. Your words are just as they were.',
    again: true,
    of: 'openai',
  },
  'apps-down': {
    status: 502,
    says: 'I can’t reach your apps right now. It isn’t you. What you asked for is still here.',
    again: true,
    of: 'composio',
  },
  'not-an-app': { status: 422, says: 'I can’t find an app at that address.', again: false },
  'app-shut': { status: 422, says: 'That app doesn’t let Kakite in yet.', again: false },
  'app-key-wrong': { status: 422, says: 'It didn’t take that key. Copy it once more.', again: false },
  'link-not-yours': {
    status: 409,
    says: 'That sign-in wasn’t begun here, so I connected nothing. Press Connect again.',
    again: false,
  },
  'app-said-no': { status: 409, says: 'It didn’t let me in, so nothing was connected.', again: false },
  'too-many-apps': { status: 429, says: 'That’s as many apps as I can hold. Disconnect one first.', again: false },
  'not-only-looks': {
    status: 422,
    says: 'By its own words this one changes something, so I’ll go on asking.',
    again: false,
  },
  'job-over': { status: 409, says: 'That one is over already.', again: false },
  'too-many-jobs': {
    status: 429,
    says: 'I’m on five things already. Let one of them finish, or stop it.',
    again: true,
  },
  'not-made': { status: 502, says: 'I couldn’t make that file. Your words are still here.', again: true },
  'file-too-big': { status: 422, says: 'That file got bigger than I can hold.', again: false },
  'files-full': {
    status: 429,
    says: 'I can’t hold more files for you. Delete some in the Library, and I’ll go on.',
    again: true,
  },
  'not-written': { status: 422, says: 'I left this one just as it was.', again: false },
  'nothing-to-say': { status: 422, says: 'There’s nothing in it that a voice could say.', again: false },
  'film-gone': { status: 410, says: 'I lost that film on the way. It’s still on this device.', again: true },
  'film-unreadable': { status: 422, says: 'I couldn’t read that. Sign it again, or type it.', again: false },
  'camera-off': { status: 0, says: 'The camera is off for me.', again: true },
  'camera-none': { status: 0, says: 'I can’t find a camera.', again: true },
  'camera-taken': { status: 0, says: 'Another app is using your camera.', again: true },
  'camera-gone': { status: 0, says: 'Your camera went away.', again: true },
  'camera-lost': { status: 0, says: 'Your camera went away. I kept what you signed.', again: true },
  'mic-off': { status: 0, says: 'The microphone is off for me, so I can’t hear them.', again: true },
  'mic-none': { status: 0, says: 'I can’t find a microphone.', again: true },
  'mic-taken': { status: 0, says: 'Another app is using your microphone.', again: true },
  'mic-gone': { status: 0, says: 'Your microphone went away.', again: true },
  'mic-ask': { status: 0, says: 'I need your microphone for that.', again: true },
  'cant-listen': { status: 0, says: 'I can’t listen for sounds in here right now.', again: true },
  'cant-hear': { status: 0, says: 'I can’t hear them in here. In Chrome, Safari or Edge I can.', again: false },
  'cant-hear-that': { status: 0, says: 'I can’t hear this language here.', again: false },
  'hears-nothing': { status: 0, says: 'I can’t hear them right now. I keep trying.', again: true },
  'mac-too-old': { status: 0, says: 'I can only hear on macOS 26 or newer.', again: false },
  'may-not-hear': { status: 0, says: 'The Mac doesn’t let me hear its sound yet.', again: true },
  'cant-turn': { status: 502, says: 'I can’t put that into another language right now.', again: true, of: 'openai' },
  'phone-away': {
    status: 0,
    says: 'I can’t find your phone. Open Kakite on it, and press “Be the camera”.',
    again: true,
  },
  'cant-film': {
    status: 0,
    says: 'This browser can’t film you for me. Another one can. Typing works here.',
    again: false,
  },
  'cant-show-signer': {
    status: 0,
    says: 'This browser can’t show the signer. Another one can. The words are all here.',
    again: false,
  },
  'too-long-to-share': { status: 422, says: 'That’s too long for a link. Send the short of it.', again: false },
  'too-many-shared': {
    status: 429,
    says: 'You have a hundred links out there. Take one back in the Library first.',
    again: false,
  },
  'nothing-to-sign': { status: 422, says: 'There’s nothing in it to sign.', again: false },
  'wrong-code': { status: 400, says: 'That isn’t the code. Look at the newest email.', again: true },
  'code-too-old': { status: 400, says: 'That code is too old now. I can send a new one.', again: true },
  'code-tries': { status: 400, says: 'Too many tries with that code. I can send a new one.', again: true },
  'same-account': { status: 409, says: 'That address already opens this account.', again: false },
  'no-account-there': { status: 404, says: 'There’s no account with that address.', again: false },
  'not-signed-in': { status: 0, says: 'This browser didn’t keep your sign-in. Does it block cookies?', again: true },
  'pass-too-old': {
    status: 400,
    says: 'I’m not waiting for that any more. Press “Continue in your browser” again.',
    again: true,
  },
  'card-changed': { status: 409, says: 'It changed a moment ago. Look at it once more.', again: false },
  'card-gap': { status: 409, says: 'Something in it is still open. Fill it in, or leave it out.', again: false },
  'card-old': { status: 409, says: 'This one is from another day.', again: false },
  'email-not-sent': { status: 502, says: 'The email didn’t go out. Try again, or use another way in.', again: true },
} as const satisfies Record<string, Said>

export const whoseIs = (code: FaultCode): Service | undefined => (FAULTS[code] as Said).of

export type FaultCode = keyof typeof FAULTS

/** Kakite's window and the notch are two pages, each with a class of its own for this. By its mark a fault is one in both. */
const MARK = Symbol.for('kakite.fault')

export class Fault extends Error {
  static override [Symbol.hasInstance](it: unknown): it is Fault {
    return typeof it === 'object' && it !== null && MARK in it
  }
  readonly [MARK] = true
  readonly code: FaultCode
  constructor(code: FaultCode, cause?: unknown) {
    super(code, { cause })
    this.name = 'Fault'
    this.code = code
  }
  get says() {
    return FAULTS[this.code].says
  }
  get again() {
    return FAULTS[this.code].again
  }
  /** Worth asking again at once, without telling anybody. After "too fast" that only makes it worse. */
  get soon() {
    return this.again && this.code !== 'too-fast'
  }
  get status() {
    return FAULTS[this.code].status
  }
}

/** The sign-in library has its own names for these. */
export const FROM_SIGN_IN: Record<string, FaultCode> = {
  INVALID_OTP: 'wrong-code',
  OTP_EXPIRED: 'code-too-old',
  TOO_MANY_ATTEMPTS: 'code-tries',
}

export const isFaultCode = (code: unknown): code is FaultCode => typeof code === 'string' && code in FAULTS

export const asFault = (error: unknown) => (error instanceof Fault ? error : new Fault('broke', error))
