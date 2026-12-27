import type { MacWordsForCalls } from '../mac-calls'

export const pt: MacWordsForCalls = {
  refused: { what: 'Seu Mac não deixa o Kakite escutar.', fix: 'Ative o Kakite nos ajustes do seu Mac e tente de novo.' },
  watch: { name: 'Um vídeo neste Mac', body: 'Em palavras, e qualquer parte em sinais.' },
  panel: {
    offer: 'Acompanhar esta chamada?',
    offerBody: 'O que eles dizem é escrito aqui, embaixo da câmera.',
    yes: 'Acompanhar',
    no: 'Agora não',
    never: 'Não perguntar mais',
    notes: 'Notas',
    answer: (keys) => `Aperte ${keys} para responder.`,
    openSettings: 'Abrir Ajustes',
    again: 'Tentar de novo',
  },
}
