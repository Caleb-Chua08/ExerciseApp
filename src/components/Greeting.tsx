interface GreetingProps {
  title: string
  subtitle: string
  overline?: string
}

export default function Greeting({ title, subtitle, overline }: GreetingProps) {
  return (
    <div className="min-w-0">
      {overline && (
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          {overline}
        </p>
      )}
      <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-sm text-ink-soft">{subtitle}</p>
    </div>
  )
}
