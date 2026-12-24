type IntroProps = {
  name: string
  title: string
  body: string
  status: string
}

export function Intro({ name, title, body, status }: IntroProps) {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-lg font-semibold">{name}</p>
      <h1 className="text-4xl font-semibold text-balance sm:text-5xl">{title}</h1>
      <p className="text-xl text-pretty">{body}</p>
      <p className="text-base text-pretty text-neutral-700 dark:text-neutral-300">{status}</p>
    </div>
  )
}
