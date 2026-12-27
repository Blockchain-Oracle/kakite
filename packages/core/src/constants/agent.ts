/** It asks for something, gets it, and thinks again. This many times, and then it answers with what it has. */
export const MOST_ROUNDS = 6
/** Of its own work. Waiting for the person's device doesn't count. */
export const AGENT_MS = 40_000
/** With less than this left it isn't worth asking once more. */
export const ROUND_NEEDS_MS = 4_000
/** Thinking counts too, and a round that runs out of room is lost. */
export const AGENT_MAX_TOKENS = 25_000
/** An answer that was checked and found wrong is asked for once more. */
export const MOST_WRONG = 2

/** A turn that waits for the device, or for them to pick. */
export const TURN_KEPT_MS = 120_000
export const MOST_TURNS = 400
export const MOST_TURNS_EACH = 3
/** Of everything a turn has said and seen, as text. */
export const LARGEST_TURN = 400_000

/** To pick from. More than this and it picks worse. */
export const MOST_ACTIONS_SHOWN = 6
/** Of what one of them takes, as text. */
export const LONGEST_TAKES = { look: 2_200, change: 4_500 } as const
/** Of what an app answers. */
export const MOST_SEEN = 14_000
