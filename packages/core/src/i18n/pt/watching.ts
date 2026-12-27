import type { Watched, WatchingWords } from '../watching'

export const pt: WatchingWords = {
  offer: 'Legendas para isto?',
  offerBody: 'O que se diz é escrito aqui, e qualquer parte pode vir em sinais.',
  yes: 'Mostrar legendas',
  signPart: 'Esta parte em sinais',
  orPress: 'Ou toque em uma linha.',
  anyLine: 'Toque em uma linha para ver em sinais.',
  stopHer: 'Parar',
  keep: 'Guardar as palavras',
  isKept: 'Guardado',
  open: 'Abrir',
  off: 'Tirar as legendas',
  sum: 'Resumir',
}

/** What a call says otherwise. */
export const watched: Watched = {
  title: 'Legendas',
  first: 'O que se diz aparece aqui.',
  onTop: 'Manter sobre o vídeo',
  goes: 'A OpenAI só recebe se você pedir notas. Ela pode guardar por 30 dias.',
  asking: { share: 'Escolha a aba do vídeo e ligue o áudio dela' },
  check: { share: 'O vídeo está tocando? Se estiver, encerre e escolha a aba de novo com o som ligado.', mac: 'O vídeo está tocando neste Mac?' },
  fix: 'Escolha a aba de novo e ligue o áudio dela na mesma janela.',
  notes: { writing: 'Resumindo', failed: 'Não funcionou. Todas as palavras estão abaixo.', ended: 'O que você assistiu', another: 'Outro vídeo', sign: 'Me diga o resumo em sinais', fileName: 'Legendas', notKept: 'Estas palavras só ficam guardadas se você quiser.' },
}
