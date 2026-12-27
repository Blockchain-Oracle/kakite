// The language model. Chosen on our own readings: every fact kept in 35 of 35 (context/product-fidelity/integrations/openai.md).
export const WRITING_MODEL = 'gpt-6.2-sol'
/** How much the English is worked on. Every one of them keeps the facts as they were read. */
export const LEVELS = ['raw', 'tidy', 'polished'] as const
export type Level = (typeof LEVELS)[number]
export const isLevel = (id: string): id is Level => (LEVELS as readonly string[]).includes(id)

export const TIDY_EFFORT = 'low'
export const TIDY_TIMEOUT_MS = 12_000
// Thinking counts towards this, so it is far more than a sentence needs.
export const TIDY_MAX_TOKENS = 3_000

/** Changing a text that's already there, a page and a half at most. */
export const MOST_TO_REWRITE = 5_000
export const REWRITE_TIMEOUT_MS = 30_000
export const REWRITE_MAX_TOKENS = 6_000
