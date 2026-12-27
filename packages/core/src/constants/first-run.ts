/** The screens of the first run, in order, and the part each belongs to. */
export const FIRST_RUN = [
  { step: 'what', part: 'what' },
  { step: 'facts', part: 'camera' },
  { step: 'camera', part: 'camera' },
  { step: 'hands', part: 'camera' },
  { step: 'place', part: 'you' },
  { step: 'key', part: 'you' },
  { step: 'tone', part: 'you' },
  { step: 'practice', part: 'try' },
  { step: 'done', part: 'try' },
] as const

export type FirstRunStep = (typeof FIRST_RUN)[number]['step']
export const FIRST_RUN_PARTS = ['what', 'camera', 'you', 'try'] as const

export const PLACES_FOR_THE_BAR = ['top', 'bottom'] as const
export type BarPlace = (typeof PLACES_FOR_THE_BAR)[number]

export const TONES = ['formal', 'casual', 'veryCasual'] as const
export type Tone = (typeof TONES)[number]

/** macOS doesn't tell us when another app already has a key, so the person presses it and we see whether it arrives. */
export const SIGN_KEYS = [
  { id: 'option-space', option: true, control: false, code: 'Space', name: 'Space' },
  { id: 'control-option-space', option: true, control: true, code: 'Space', name: 'Space' },
  { id: 'control-option-s', option: true, control: true, code: 'KeyS', name: 'S' },
] as const
export type SignKey = (typeof SIGN_KEYS)[number]
export type SignKeyId = SignKey['id']

export const signKey = (id: string): SignKey => SIGN_KEYS.find((key) => key.id === id) ?? SIGN_KEYS[0]

/** As they are printed on a Mac's keyboard. */
export const keyCaps = ({ option, control, name }: SignKey, space: string) => [
  ...(control ? ['⌃'] : []),
  ...(option ? ['⌥'] : []),
  name === 'Space' ? space : name,
]
