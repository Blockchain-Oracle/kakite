import type { Language } from '@app/core/i18n'

/** For whoever signs a page to them. Small, because the page that says something broke carries it too. */
export const signedWords = {
  en: { play: 'Sign it to me', stop: 'Stop signing', signer: 'Sign-Speak’s avatar, a woman signing in American Sign Language', short: 'The short version', all: 'All of it' },
  es: { play: 'Dímelo en señas', stop: 'Parar las señas', signer: 'El avatar de Sign-Speak, una mujer que habla en Lengua de Señas Americana', short: 'La versión corta', all: 'Todo' },
  fr: { play: 'Me le signer', stop: 'Arrêter les signes', signer: 'L’avatar de Sign-Speak, une femme qui signe en langue des signes américaine', short: 'En bref', all: 'Tout' },
  pt: { play: 'Me diga em sinais', stop: 'Parar os sinais', signer: 'O avatar da Sign-Speak, uma mulher sinalizando em Língua de Sinais Americana', short: 'A versão curta', all: 'Tudo' },
} satisfies Record<Language, Record<'play' | 'stop' | 'signer' | 'short' | 'all', string>>
export type SignedWords = (typeof signedWords)['en']
