import type { PhoneWords } from '../phone'

export const pt: PhoneWords = {
  about: 'Sinalize, e está escrito. Receba o inglês em sinais. Ponha as palavras embaixo de um vídeo seu em sinais.',
  menu: 'Colocar no seu celular',
  title: 'Deixe no seu celular',
  body: 'Abre como um app, pronto para seus sinais.',
  fresh: 'Abre como um app. O que você guardou fica neste navegador.',
  share: 'Abre como um app, e você pode compartilhar vídeos e mensagens com ele.',
  add: 'Adicionar',
  later: 'Agora não',
  close: 'Entendi',
  presses: { dots: 'Os três pontos', share: 'Compartilhar', more: 'Ver Mais', plus: 'Adicionar à Tela de Início', add: 'Adicionar', install: 'Adicionar aplicativo à tela inicial do dispositivo' },
  how: 'Toque nestes, um depois do outro',
  elsewhere: (browser) => `Esta página está aberta dentro de outro app. Abra no ${browser} para adicionar.`,
}
