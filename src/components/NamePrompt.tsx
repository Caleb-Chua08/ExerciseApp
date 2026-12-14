import { useState } from 'react'
import { Dumbbell } from 'lucide-react'
import Button from './Button'

interface NamePromptProps {
  /** Called with the trimmed name once the person identifies themselves. */
  onSubmit: (name: string) => void
}

/**
 * First-run identity gate: asks who this device tracks. The name scopes the
 * device's sync row, so two people can share one app without the admin page
 * mixing up their progress.
 */
export default function NamePrompt({ onSubmit }: NamePromptProps) {
  const [draft, setDraft] = useState('')

  const submit = () => {
    const name = draft.trim()
    if (name) onSubmit(name)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div className="animate-rise-in w-full max-w-sm rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white">
          <Dumbbell className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink">Who's working out?</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Enter your name — progress is tracked per person, so the admin page shows each of you
          separately.
        </p>
        <input
          type="text"
          value={draft}
          maxLength={24}
          placeholder="Your name"
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
          }}
          className="mt-6 w-full rounded-xl border border-line bg-canvas px-4 py-2.5 text-base text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-accent"
        />
        <Button className="mt-4 w-full" onClick={submit} disabled={!draft.trim()}>
          Let's go
        </Button>
      </div>
    </div>
  )
}
