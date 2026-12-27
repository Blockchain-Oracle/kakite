import type { RewritingWords } from '../rewriting'

export const pt: RewritingWords = {
  open: 'Reescrever',
  title: 'Deixar o texto',
  ways: { shorter: 'Curto', simpler: 'Simples', friendlier: 'Amigável', formal: 'Formal' },
  sign: 'Sinalizar a mudança',
  hint: 'Sinalize o que deve mudar. Por exemplo: “Ponha sexta, não quinta.”',
  working: 'Reescrevendo',
  signed: 'Você sinalizou',
  now: 'Agora',
  before: 'Antes',
  same: 'Nada mudou. Tente de outro jeito.',
  lost: (facts) => `O texto não diz mais ${facts}.`,
  added: (facts) => `Agora o texto diz ${facts}. Antes não dizia.`,
  use: 'Usar este',
  back: 'Desfazer',
  leave: 'Deixar como estava',
  did: 'Reescrito.',
  trouble: {
    failed: 'Não deu certo. Seu texto está como você vê. Tente de novo.',
    offline: 'Você está sem conexão. Seu texto está como você vê. Tente quando voltar.',
    tooLong: 'É longo demais para uma vez. Escolha uma parte.',
    used: 'A escrita de hoje acabou. Seu texto está como você vê.',
  },
}
