import type { Language } from '../i18n'

/** Who signs to you. Not the woman who stands for you when you sign, so it's always clear who is talking. */
export const READER_AVATAR = 'v2-subject-3'
export const AVATAR_MODEL = 'slg.3.md'
/** The colour asked for behind her. */
export const READER_COLOUR = '#E6DBFF'

/** What a browser really shows for it. The room is painted to match. */
export const READER_ROOM = '#e5dbff'
export const READER_WAITS = '/signers/reader-waits.mp4'
/** The same moment as the film's first picture, cut out. It stands under the film until that plays, and instead of it where it can't. */
export const READER_STILL = '/signers/reader.webp'
/** One square of the colour behind her. macOS shows films lighter than the page, so the room round her is painted with a film too. */
export const READER_ROOM_FILM = '/signers/reader-room.mp4'

/** The longest thing to read in one go: about four pages. */
export const MOST_TO_READ = 10_000
/** Never signed in one go: past this it's cut between two words if there's no better place. */
export const LONGEST_SENTENCE = 180
/** A film takes about two seconds to make, and then as long as it lasts. So the first one is short, even just "Hello Ana,", and the rest are ready before they're needed. */
export const EASY_SENTENCE = { first: 45, rest: 100 }
/** Nobody breathes after two words, except after a greeting. */
export const SHORTEST_PIECE = { first: 8, rest: 18 }
/** How long a sentence takes to sign, measured on six films. Only a guess until its film is made. */
export const SIGNING_S = { least: 2, perWord: 0.37 }

export const FILM_EVERY_MS = 400
/** Our own proxy gives up at 60 seconds. */
export const FILM_WAIT_MS = 45_000
/** Got ready with the one she's on, so she never stops between sentences. More would be paid for and maybe never seen. */
export const FILMS_AHEAD = 2

export const SLOW = 0.65

export const LETTER_TIMEOUT_MS = 40_000
export const LETTER_MAX_TOKENS = 12_000
/** Somebody is standing still, waiting for one short sentence. */
export const WORD_TIMEOUT_MS = 15_000
export const WORD_MAX_TOKENS = 800

/** A photo is made smaller on their own device before it's sent. */
export const PHOTO_SIDE = 1_800
export const MOST_FILE_BYTES = 4_000_000
export const LETTER_FILES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const

/** Asked with one press, and answered from the letter alone. */
export const IN_SHORT = 'In one to three short sentences: what is this about, and what do they ask me to do, by when?'

/** From here on she first signs what it's about and what they ask. Something shorter is quicker to watch than to sum up. */
export const LONG_LETTER = 400
/** Nobody stands waiting longer than this for the short version. Then she starts with the letter. */
export const SHORT_WAIT_MS = 7_000

/** The example letter, already signed by the same avatar, one film for each piece of it. */
export const letterFilm = (piece: number) => `/samples/letter/${piece}.mp4`

export const LETTERS = {
  en: 'Hi, the water in the building will be off on Tuesday, January 12, from 9 in the morning until 1. Please don’t use the washing machine that day. Someone has to be home at 2, so we can check the taps. Can you be there? If not, write to me before Friday.\n\nThanks,\nMarta',
  es: 'Hola, el martes 12 de enero no habrá agua en el edificio, de 9 de la mañana a 1 de la tarde. Por favor, no uses la lavadora ese día. Alguien tiene que estar en casa a las 2 para revisar los grifos. ¿Puedes estar? Si no, escríbeme antes del viernes.\n\nGracias,\nMarta',
  fr: 'Bonjour, l’eau de l’immeuble sera coupée le mardi 12 janvier, de 9 h du matin à 13 h. Merci de ne pas utiliser la machine à laver ce jour-là. Quelqu’un doit être à la maison à 14 h, pour que nous vérifiions les robinets. Pouvez-vous être là ? Sinon, écrivez-moi avant vendredi.\n\nMerci,\nMarta',
  pt: 'Oi, a água do prédio vai ser cortada na terça-feira, 12 de janeiro, das 9 da manhã até a 1 da tarde. Por favor, não use a máquina de lavar nesse dia. Alguém precisa estar em casa às 2, para vermos as torneiras. Você pode estar? Se não, me escreva antes de sexta.\n\nObrigada,\nMarta',
} as const satisfies Record<Language, string>
