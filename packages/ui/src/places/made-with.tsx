// Whose work Kakite stands on. Some of it is given away for nothing, for one thing in return: that it's said here who made it.
import { ExternalLink } from 'lucide-react'

type Its = { name: string; does: string; by?: string; link: string; licence?: string }
const ONLINE: Its[] = [
  {
    name: 'Sign-Speak',
    does: 'Reads your signing, signs back, and speaks for you',
    by: 'The people who sign to you are made on a computer. Nobody who signs has checked their signing yet',
    link: 'https://sign-speak.com',
  },
  { name: 'OpenAI', does: 'Thinks, writes and draws', link: 'https://openai.com' },
  { name: 'Composio', does: 'Connects your apps', link: 'https://composio.dev' },
]
const HERE: Its[] = [
  {
    name: 'WeSpeaker',
    does: 'Tells voices apart',
    by: 'The WeSpeaker team. Stored in half the size by us',
    link: 'https://github.com/wenet-e2e/wespeaker',
    licence: 'CC BY 4.0',
  },
  {
    name: 'pyannote',
    does: 'Hears where one voice ends and the next begins',
    by: 'Hervé Bredin',
    link: 'https://huggingface.co/pyannote/segmentation-3.0',
    licence: 'MIT',
  },
  {
    name: 'YAMNet',
    does: 'Knows a knock, a baby, a song',
    by: 'Google',
    link: 'https://huggingface.co/audiojs/yamnet',
    licence: 'Apache 2.0',
  },
  {
    name: 'CREMA-D',
    does: 'Taught it what a maybe angry voice sounds like',
    by: '91 actors, and Cao, Cooper, Keutmann, Gur, Nenkova and Verma',
    link: 'https://github.com/CheyneyComputerScience/CREMA-D',
    licence: 'ODbL',
  },
  {
    name: 'AMI meetings',
    does: 'Taught it what a calm meeting sounds like',
    by: 'The AMI Consortium',
    link: 'https://groups.inf.ed.ac.uk/ami/corpus/',
    licence: 'CC BY 4.0',
  },
  {
    name: 'MediaPipe',
    does: 'Sees where your hands and your face are',
    by: 'Google',
    link: 'https://ai.google.dev/edge/mediapipe',
    licence: 'Apache 2.0',
  },
  {
    name: 'ONNX Runtime',
    does: 'Runs the first three',
    by: 'Microsoft',
    link: 'https://onnxruntime.ai',
    licence: 'MIT',
  },
]
const List = ({ of }: { of: Its[] }) => (
  <div className="list">
    {of.map(({ name, does, by, link, licence }) => (
      <a className="item bare" key={name} href={link} target="_blank" rel="noreferrer">
        <span>
          <b>{name}</b>
          <small>
            {does}
            {by && (
              <>
                <br />
                {by}
              </>
            )}
          </small>
        </span>
        <span className="end">
          {licence}
          <ExternalLink size={18} aria-hidden />
        </span>
      </a>
    ))}
  </div>
)

export const MadeWith = () => (
  <>
    <h2 className="part">On this device, given away by the people who made it</h2>
    <List of={HERE} />
    <h2 className="part">Over the internet</h2>
    <List of={ONLINE} />
    <p className="gap foot">
      <a className="btn plain" href="/licences.txt" target="_blank" rel="noreferrer">
        Everybody else, with their licences
      </a>
    </p>
  </>
)
