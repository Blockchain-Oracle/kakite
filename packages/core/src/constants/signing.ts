export const FINAL_MODEL = 'iris.5.glance'
export const DRAFT_MODEL = 'iris.5.glimpse'
// The second reading uses the careful model, not the same one again, or "both agree" would mean little.
export const CHECK_MODEL = 'iris.5.gaze'
export const DRAFTS_PER_SECOND = 3
/** The only speech model there is. */
export const HEARING_MODEL = 'asr.1'
export const READING_FPS = 30

export const CAMERA = { width: 640, height: 480, frameRate: 30 } as const

export const PASS_LIFETIME_S = 600
// Stop using a pass this long before it runs out, so it can't expire on the way.
export const PASS_MARGIN_S = 30

// Frames the server already has from just before the start.
export const PREROLL_FRAMES = 8

// How long after preparing a call its offer waits for our own network addresses. Sent later, they cost a round trip.
export const ADDRESS_WAIT_MS = 600

export const DEADLINE_MS = {
  answer: 8_000,
  hangUp: 3_000,
  ready: 4_000,
  // Of 41 live turns, nine in ten had their words by 2.5 s. After this the recording is read too, and the first to answer is used.
  finalWords: 3_000,
  // The live line holds one of the account's two places, so it isn't kept for a word that may never come.
  lateWords: 7_000,
  recording: 60_000,
  avatar: 6_000,
} as const

// Measured on 25 signed sentences: hands are never down this long in the middle of one (worst 0.53 s).
export const HANDS_DOWN = { below: 0.85, forMs: 700 } as const
// Hands that vanish higher up were probably missed, not lowered. Wait longer before believing it.
export const HANDS_VANISHED = { above: 0.7, forMs: 1_600 } as const
// An open palm is held up to 1.3 s inside ordinary signing, so a palm that means "stop" is held longer.
export const PALM_HELD_MS = 2_000

// An open line costs nothing until someone signs, but it holds one of the account's two places.
export const LINE_KEPT_OPEN_MS = 30_000
// A sample clip's last sign needs a moment after it, as a person gives it.
export const STILL_AFTER_MS = 400
// The words often come just after the recording was asked for too, so the wait isn't explained at once.
export const SAYS_SLOW_AFTER_MS = 2_000
// Nobody should pay for a page left filming.
export const LONGEST_TURN_MS = 60_000
// From here on, the time left is shown, and the ring round the picture empties.
export const TURN_NEARLY_OVER_MS = 15_000
// A clip from a file or the recorder can be a touch longer than what was asked for.
export const CLIP_SLACK_S = 2
// Less than about two sentences left today: say so.
export const NEARLY_USED_S = 60

/** A passage from someone's own video is made no bigger than this. Our own camera films at 480 too. */
export const PASSAGE_SHORT_SIDE = 480
export const RECORDING_BITS_PER_SECOND = 1_500_000
export const RECORDING_PIECE_MS = 1_000
// Kept from before "Sign now", for anyone who starts a moment early.
export const RECORDING_LEAD_S = 0.6
// The shared proxy cuts any request at 60 seconds, so a clip on a slow line goes up in pieces.
export const PIECE_BYTES = 2 * 1_048_576
export const MAX_PIECES = 6
export const PIECE_TRIES = 3
/** How long our server keeps a clip, so that both readers can have it and a retry needn't send it again. Said on screen. */
export const CLIP_KEPT_MS = 5 * 60_000
export const READING_CHECK_EVERY_MS = 700

export const MAX_HINT_LENGTH = 500

/** How long a camera stays on for a turn that is about to begin. */
export const LEFT_ON_MS = 1_500
/** Waving to start. Measured on 71 clips of signing: see context/acceptance/S06.md. */
export const WAVE = {
  /** Back-and-forths it takes, each half counted, inside this long. */
  swings: 4,
  withinMs: 2_200,
  /** How far each half goes, in lengths of the hand. */
  swing: 0.25,
  /** The hand beside the face, in widths of the face. Somebody behind has a smaller one. */
  hand: { least: 0.6, most: 2.6 },
  reach: 3,
  /** It stays this level while it waves, in widths of the face. */
  level: 0.45,
  /** Two that are this near each other are one hand, in lengths of it. */
  sameHand: 0.6,
  /** Fingers this much up, and this straight. */
  upright: 0.6,
  straight: 1.03,
  /** The face, in heights of the picture: about a metre away. And how far it may be turned. */
  near: 0.13,
  turned: 0.3,
  /** A blurred picture or two is not the end of a wave. */
  missedMs: 350,
  /** The hand has come to rest, or this is long enough to have waited for it. */
  stillMs: 400,
  atMostMs: 1_500,
  /** The camera may be on for hours, so it looks now and then until there's a hand, and closely for a while after. */
  looksPerSecond: { idle: 4, near: 15 },
  nearForMs: 2_500,
  camera: { width: 640, height: 480, frameRate: 15 },
} as const

export const HAND_FILES = '/hands/0.10.35'
export const HANDS_SEEN_PER_SECOND = 10
// While checking the camera nothing else is running, and the lines have to keep up with fast hands.
export const HANDS_MIRRORED_PER_SECOND = 30
// Long enough that ordinary pauses and blurred frames don't nag.
export const HELP_AFTER_MS = 2_500
// Nobody signs for this long without showing a hand. Stop paying for an empty picture.
export const NOBODY_THERE_MS = 10_000
/** Mean brightness, 0 to 255. */
export const TOO_DARK = 45

// Past this we say "sign now" anyway and read the recording. A first line takes 4 to 6 s (measured); one prepared early, about 1.
export const LINE_PATIENCE_MS = 7_000
export const UNDO_MS = 10_000
export const MAX_TIDY_LENGTH = 4_000

/** How long a line may be cut off before we stop hoping. */
export const DISCONNECTED_MS = 5_000
