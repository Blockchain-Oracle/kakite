// Mac update and release notices. The browser download belongs in the sidebar.
import { Sparkles, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { device } from '../data/this-device.ts'
import { Button } from '../parts/button.tsx'
import { useWhere } from '../parts/which-window.tsx'

export function KeepsNew() {
  return device().keepsNew ? <NewKakite {...device().keepsNew!} /> : null
}

const Line = ({
  icon,
  children,
  does,
  away,
}: {
  icon: ReactNode
  children: ReactNode
  does: ReactNode
  away?: () => void
}) => (
  <div className="fresh">
    <span className="mark">{icon}</span>
    <p>{children}</p>
    {does}
    {away && (
      <Button look="round" aria-label="Not now" onClick={away}>
        <X size={20} aria-hidden />
      </Button>
    )}
  </div>
)

function NewKakite({ waiting, hear, startAgain, news, knows }: NonNullable<ReturnType<typeof device>['keepsNew']>) {
  const { go } = useWhere()
  const [version, setVersion] = useState<string | null>(null)
  const [isNew, setIsNew] = useState<{ says: string; to: string } | null>(null)
  useEffect(() => {
    void waiting().then(setVersion)
    void news().then(setIsNew)
    return hear(setVersion)
  }, [waiting, news, hear])
  const seen = () => {
    void knows()
    setIsNew(null)
  }
  if (version)
    return (
      <Line
        icon={<Sparkles size={21} aria-hidden />}
        does={<Button onClick={() => void startAgain()}>Start it</Button>}
      >
        A newer Kakite is here. It goes in when I start again.
      </Line>
    )
  if (isNew)
    return (
      <Line
        icon={<Sparkles size={21} aria-hidden />}
        does={
          <Button
            look="plain"
            onClick={() => {
              seen()
              go(isNew.to)
            }}
          >
            Show me
          </Button>
        }
        away={seen}
      >
        {isNew.says}
      </Line>
    )
  return null
}
