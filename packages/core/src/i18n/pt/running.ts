import type { RunningWords } from '../running'

export const pt: RunningWords = {
  line: {
    offline: 'Sem conexão. O que você guardou está aqui.',
    server: 'Servidor fora do ar. Seus textos estão aqui.',
    signing: 'A leitura de sinais está fora do ar.',
    used: 'Os sinais de hoje acabaram. Digite.',
    writing: 'O inglês está saindo sem correção.',
  },
  title: 'Está funcionando?',
  looking: 'Verificando…',
  all: 'Tudo funciona.',
  some: 'Nem tudo. Veja o que você pode fazer.',
  unsure: 'Nenhuma falha que a gente saiba. Falta verificar algumas partes.',
  works: 'Funciona',
  isDown: 'Fora do ar',
  part: 'Em parte',
  used: 'Acabou por hoje',
  unknown: 'Ainda não verificado',
  help: 'Guias e soluções',
  tell: 'Conte o que aconteceu',
  makers: 'A Sign-Speak lê os sinais, e sinaliza para você. A OpenAI corrige as palavras. Sabemos disso pelos nossos últimos pedidos.',
  parts: {
    sign: { noServer: 'Você pode digitar e copiar. Nada do que guardou se perdeu.', noSigning: 'Digite. Continua sendo corrigido, e o resto continua sendo feito.', noWriting: 'Suas palavras saem como foram lidas. As tarefas e as respostas esperam.' },
    read: { noServer: 'O inglês que você colou continua aqui.', noSigning: 'Você ainda pode ler o inglês, e tocar em uma palavra para ver o que significa.', noWriting: 'Cartas em inglês continuam vindo em sinais. Fotos e perguntas esperam.' },
    videos: { noServer: 'Os vídeos que você guardou ainda abrem.', noSigning: 'Os que estão prontos ainda abrem. Os novos esperam.', noWriting: undefined },
    calls: { noServer: 'As chamadas que você guardou continuam aqui.', noSigning: 'As chamadas que você guardou continuam aqui.', noWriting: 'O que as pessoas dizem continua sendo escrito. As notas esperam.' },
    kept: { noServer: undefined, noSigning: undefined, noWriting: undefined },
  },
}
