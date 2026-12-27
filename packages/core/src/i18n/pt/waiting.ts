import { MOST_NAMED } from '../lists.ts'
import type { WaitingWords } from '../waiting'

const PESSOAS = ['Ninguém', 'Uma pessoa', 'Duas pessoas', 'Três pessoas', 'Quatro pessoas', 'Cinco pessoas', 'Seis pessoas', 'Sete pessoas', 'Oito pessoas']
const COISAS = ['', 'Uma coisa', 'Duas coisas', 'Três coisas', 'Quatro coisas', 'Cinco coisas', 'Seis coisas', 'Sete coisas', 'Oito coisas']
const e = new Intl.ListFormat('pt', { type: 'conjunction' })

export const pt: WaitingWords = {
  title: 'O que espera por você',
  headline: (names, waiting) => {
    const [first = ''] = names
    if (names.length === 0) return 'Ninguém novo escreveu.'
    if (names.length === 1) return waiting.length === 0 ? `${first} escreveu. Não espera resposta.` : `${first} escreveu e espera resposta.`
    const wrote = `${PESSOAS[names.length] ?? names.length} escreveram.`
    if (waiting.length === 0) return `${wrote} Ninguém espera resposta.`
    if (waiting.length === names.length) return `${wrote} ${names.length === 2 ? 'As duas' : 'Todas'} esperam resposta.`
    return `${wrote} ${waiting.length === 1 ? `Só ${waiting[0]} espera` : `${e.format(waiting)} esperam`} resposta.`
  },
  day: (many) => `${COISAS[many] ?? `${many} coisas`} hoje.`,
  today: 'Hoje',
  allDay: 'O dia todo',
  more: (many) => `e mais ${many}`,
  alreadyOn: (what, time) => `Você já tem “${what}” às ${time}.`,
  answer: 'Responder',
  answerTo: (who) => `Responder a ${who}`,
  open: 'Abrir no Mail',
  others: (names) => (names.length > MOST_NAMED ? `Outras ${names.length} pessoas também escreveram` : `${e.format(names)} também ${names.length === 1 ? 'escreveu' : 'escreveram'}`),
  looking: 'Olhando seu e-mail',
  look: 'Buscar e-mails novos',
  lookedAt: (time) => `Visto às ${time}`,
  toMe: 'Me diga em sinais',
  failed: { closed: 'O Mail não está aberto.', notAllowed: 'Seu Mac não deixa o Kakite olhar no Mail.', empty: 'O Mail neste Mac ainda não tem uma conta.', slow: 'O Mail demorou demais para responder.', failed: 'O Mail não respondeu.', sorting: 'Não deu para ver quem espera resposta agora.' },
  again: 'Tentar de novo',
  notOpened: 'O Mail não abriu essa mensagem.',
  apps: {
    title: 'Seus apps',
    calendar: {
      name: 'Olhar no meu calendário',
      off: 'Isso pode estar no seu calendário.',
      body: 'Para dizer o que você tem, e se está livre. O que responde à sua pergunta vai com ela para a OpenAI, e nós não guardamos.',
      failed: 'Seu calendário não abriu.',
    },
    mail: {
      name: 'Olhar no Mail',
      off: 'Isso pode estar no seu e-mail.',
      body: 'Para ver quem espera resposta, uma vez por dia e quando você pergunta. As mensagens mais novas de pessoas vão para a OpenAI, e nós não guardamos. Nada é enviado nem apagado.',
      failed: 'O Mail não respondeu.',
      only: 'É o app Mail do seu Mac. Ele não vê e-mails que você só abre no navegador.',
    },
    turnOn: 'Ativar',
    asking: 'Seu Mac está perguntando a você',
    refused: 'Seu Mac ainda não permitiu.',
    openPane: 'Abrir os ajustes do seu Mac',
    empty: 'O Mail neste Mac ainda não tem uma conta. Adicione a sua lá primeiro.',
    openMail: 'Abrir o Mail',
    notOn: 'Não funcionou. Tente de novo.',
  },
}
