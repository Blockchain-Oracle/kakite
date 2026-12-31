// Every number signing works by. Where a number was measured, the page that says so is context/research/build/measured-2026-12-28.md.

/** Sign-Speak reads 640x480, 480x640 and 1280x720. Any other shape gives nothing back, and no error. */
export const PICTURE = { long: 640, short: 480, fps: 30 } as const
/** Asked from the camera. More than we send, so somebody who sits far away can be cut out and still be sharp. */
export const CAMERA = { width: 1280, height: 720, fps: 30 } as const

/* ---------- when a sentence starts and ends ---------- */

/** Hands are up above this line. Measured on 25 sentences: never down longer than 0.53 s in the middle of one. */
export const HANDS_DOWN = { below: 0.85, forMs: 700 } as const
/** Hands that vanish higher up were probably missed, not lowered. */
export const HANDS_VANISHED = { above: 0.7, forMs: 1_600 } as const
/** The small stop between two sentences: hands this still, this long, after this much signing. Guess, until people who sign have tried it. */
export const SMALL_PAUSE = { forMs: 480, still: 0.35, afterMs: 1_800 } as const
/** Shorter than this is a hand passing by, not a sign. */
export const SHORTEST_SIGNING_MS = 350
/** Nobody signs this long without showing a hand. */
export const NOBODY_THERE_MS = 20_000
/** A person considering what to sign gets longer than an empty chair. */
export const DESK_IDLE = { thinkingMs: 40_000, awayMs: 10_000 } as const
/** Long enough to sit there and think of what to say. */
export const HELP_AFTER_MS = 5_000
/** The hand finder is 9 MB the first time. When it isn't there this long after the camera, they say themselves when they're done. */
export const FINDER_LATE_MS = 1_200
/** While the hand finder is on its way, what it would have looked at is kept, this long at the most. Later than that, only you can say when you've finished. */
export const MISSED_AT_MOST_MS = 60_000
/** The hand that's up by itself is the one you sign with: in this many looks at least, and this much of them. Measured on 19 films, both ways round: a right-hander was never taken for a left-hander. */
export const LEADS = { looks: 8, share: 0.7 } as const
/** This many turns after each other, before it asks. */
export const LEADS_BEFORE_ASKING = 2
/** Mean brightness, 0 to 255. */
export const TOO_DARK = 45
/** Darker than any room at night: something lies on the lens. */
export const COVERED = 3

/* ---------- looking at the picture, on the device ---------- */

export const HANDS_A_SECOND = 10
export const FACES_A_SECOND = 2
/** A second face this big, next to yours, could be the one who's signing. */
export const COULD_BE_YOU = 0.6
/** Between two looks nobody moves further than this many widths of their own face. Further away is somebody else. */
export const SAME_FACE_WITHIN = 1.5
/** A face is missed now and then: they look away, or bend down. After this they've left. */
export const LEFT_MS = 3_000
/** Somebody has to be there this long before we ask. People walk past. */
export const TWO_PEOPLE_FOR_MS = 1_200
/** The room somebody needs to sign in, in widths of their own face, and how far under the top of it the face sits. */
export const SIGNING_ROOM = { width: 9, faceFromTop: 0.3 } as const
/** Only cut closer when it really brings them nearer. */
export const CUT_WHEN_UNDER = 0.8

/* ---------- the camera, when nobody is signing ---------- */

/** Checking your camera. A face wider than this, in widths of the picture, leaves no room for the hands beside it. */
export const TOO_CLOSE = 0.28
/** What it says about your hands holds this long, so one blurred look doesn't make the words jump. */
export const SAYS_FOR_MS = 900
/** Waving to start. Measured on 71 clips of signing. */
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
  looks: { idle: 4, near: 15 },
  nearForMs: 2_500,
  camera: { width: 640, height: 480, fps: 15 },
  /** Started by mistake this often in a day, and it asks whether to stop. */
  mistakes: 3,
} as const

/** A hand held up in a talk with several people. */
export const RAISED = {
  /** The top of the head, over the middle of the face, in widths of the face. The fingertips are above that. */
  headTop: 0.6,
  reach: 2.4,
  upright: 0.6,
  /** It stays where it is, this near, for this long. No sign does that up there. */
  still: 0.25,
  forMs: 900,
  missedMs: 250,
  /** It came up on its way there. Hands that were up for longer before that were signing. */
  comesUpMs: 900,
  /** On its way down it's still a hand that's up. After this long somewhere else, it's signing. */
  leavesMs: 700,
} as const

/* ---------- your phone as the camera ---------- */

export const PHONE = {
  /** It says "still here" this often. This long without a word, and it has gone: asleep, or out of the room. */
  hereEveryMs: 1_000,
  goneAfterMs: 3_500,
  /** From the first word to a picture that can come. Then it's tried again, another way round. */
  joinsWithinMs: 15_000,
  tryAgainMs: 1_000,
  /** Somebody wants to sign now. After this the computer's own camera is used. */
  foundWithinMs: 2_500,
  picturesWithinMs: 5_000,
  /** From waiting for a wave to signing, the camera isn't turned off and on again. */
  staysOnMs: 1_000,
  bitsASecond: 4_000_000,
  /** How long the way round through Cloudflare may be used, and when a new one is asked for. */
  wayLastsS: 3_600,
  wayIsFreshMs: 1_800_000,
} as const

/* ---------- the live line ---------- */

/** Pictures Sign-Speak already has from just before a sentence. A hand is seen a moment after it moved. */
export const PICTURES_BEFORE = 10
/** Held from before and after a sentence, when it's played to the line late. */
export const HELD_AROUND_MS = 400
/** Two looks for hands take this long on a slow computer. Hands are never taken to have come up longer ago than that. */
export const CAME_UP_WITHIN_MS = 700
export const HELD_QUALITY = 0.92
/** In a talk the camera stays on. The live place goes back when nobody signs or is signed to, and is asked for again with the next hands. */
export const IN_A_TALK = { lineRestsMs: 60_000, lineAgainMs: 20_000, filmsNothingMs: 20_000 } as const
/** From the first ask to a line that's really reading. Measured: 5 to 9 s. After this the film is read instead. */
export const LINE_READY_WITHIN_MS = 15_000
/** Once the line is up, the picture is on its way in well under a second. After this it isn't coming: the camera went off, or the browser gave up. */
export const PICTURES_FLOW_WITHIN_MS = 8_000
/** The first addresses are there at once. Later ones are sent after it. */
export const ADDRESS_WAIT_MS = 100
export const DISCONNECTED_MS = 5_000
export const LINE_ANSWERS_MS = 8_000
export const HANG_UP_MS = 3_000
/** The words came 1.1 to 4.7 s after a sentence. After this the film is read instead. */
export const WORDS_WITHIN_MS = 9_000
/** How often an open line says "I'm still here", and when our server takes it as gone. */
export const STILL_HERE_EVERY_MS = 3_000
export const GONE_AFTER_S = 10
/** Taken at the start of a line, and always this far ahead while it goes on. */
export const SECONDS_AHEAD = 60
/** With nothing left, the last sentence may still be read. Then our server hangs up. */
export const LAST_WORDS_S = 15
/** One line, whoever has it. The device says how much of it was used, so our server doesn't let one go on for ever. Whoever is still signing gets a new one by itself. */
export const LONGEST_LINE_S = 1_200
/** Less than this isn't worth starting for. */
export const LEAST_SECONDS = 5
export const PASS_LASTS_S = 120

/* ---------- the signer ---------- */

export const SIGNER = {
  /** Kept ready after somebody signed, while Kakite thinks of what to say back. A new line takes 5 seconds, and there are only two. */
  restsMs: 20_000,
  /** Kept after the last sentence, because they may answer it. */
  afterMs: 6_000,
  /** Then films are asked for instead. A new line was ready in 4 to 5 s. */
  startsWithinMs: 12_000,
  /** Slower, as a part of the usual speed. Under it a hand starts to jump: about 25 pictures a second come in. */
  slower: 0.7,
  /** Measured on 9 sentences: 11 to 17 letters a second. */
  lettersASecond: 13,
  /** Up to here all of it is signed at once. Longer, and the short version comes first. */
  shortParts: 3,
  shortSeconds: 20,
  /** Sentences asked for ahead of the one you're watching. What's begun is paid, so live it's only one. A film takes 7 s to make. */
  aheadLive: 1,
  aheadFilms: 2,
  /** The word that a sentence starts comes a moment before its picture. */
  pictureLateMs: 350,
  /** After "done" the hands still come down, for 1.2 s. When another sentence follows it starts 50 ms after, and nothing waits. */
  settlesMs: 1_100,
  /** Kept back at the start, so an uneven line doesn't show. */
  cushionMs: 160,
  /** How long it looks at how quickly pictures come in. */
  pacedOverMs: 1_500,
  /** With less than this in hand it plays a little slower, so it never stands still in the middle of a sign. */
  thinMs: 300,
  slowest: 0.5,
  /** This long without the next picture, and it says so. */
  stallsMs: 900,
  /* what's kept of it on the device */
  bitsASecond: 3_000_000,
  fps: 30,
  wholePictureEveryMs: 1_000,
  /** Open pictures are big: a hundred of them bring a page down. */
  mostWaiting: 6,
} as const

/** One sentence on a film. Nobody writes a longer one, but somebody can paste it. */
export const MOST_SIGNED_AT_ONCE = 2_000
/** A film of a sentence was there after 7 s, and three at once after 13. The server's front door gives up at 60. */
export const FILM_SIGNED_WITHIN_MS = 45_000

/* ---------- slow internet ---------- */

/** Below this the live picture can't get through. A piece this small doesn't say how fast it is. */
export const SLOW = { bitsASecond: 1_000_000, leastBytes: 100_000 } as const
export const SPEED_KNOWN_FOR_MS = 5 * 60_000
/** The live picture is held back when the browser aims lower than this. It starts low, so the first seconds don't count. */
export const LINE_HELD_BACK = { bitsASecond: 500_000, notBeforeMs: 5_000 } as const

/* ---------- the film of it ---------- */

/** A browser makes about 800,000 of it. Never lighter, not even for slow internet: under 400,000 a day and a whole sentence came out wrong. */
export const FILM_BITS_A_SECOND = 1_500_000
/** A whole picture this often: a film can only be cut at one. */
export const WHOLE_PICTURE_EVERY_MS = 1_000
/** With shorter ones, less has to be read again when something goes wrong. */
export const LONGEST_FILM_S = 120
/** Kept from just before a sentence, and after it. */
export const FILM_BEFORE_S = 0.6
export const FILM_AFTER_S = 0.3
/** The server's front door cuts any upload at 60 seconds, so a film goes up in pieces, small enough for very slow internet. */
export const PIECE_BYTES = 512 * 1_024
export const MOST_PIECES = 60
export const PIECE_TRIES = 3
/** A film can be a touch longer than what was asked for. */
export const FILM_SLACK_S = 2
export const LOOK_AT_READING_EVERY_MS = 900
/** 30 to 45 s when it was measured. */
export const FILM_READ_WITHIN_MS = 150_000
/** Our server lets go of a film this long after its last piece, sent on or not. */
export const FILM_KEPT_BY_US_S = 600
export const MOST_HINT = 500

/** "I wasn't done" works this long. */
export const TAKE_BACK_MS = 10_000
/** After two readings that saw nothing it stops asking you to sign again. */
export const MISSES_BEFORE_TYPING = 2
