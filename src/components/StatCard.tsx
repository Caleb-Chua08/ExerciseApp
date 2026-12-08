import type { LucideIcon } from 'lucide-react'

const toneClasses = {
  rose: 'bg-rose-50 text-rose-600',
  amber: 'bg-amber-50 text-amber-600',
} as const

export type StatTone = keyof typeof toneClasses

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string
  subtext?: string
  tone?: StatTone
  className?: string
}

export default function StatCard({
  icon: Icon,
  label,
  value,
  subtext,
  tone = 'rose',
  className = '',
}: StatCardProps) {
  return (
    // Not interactive on purpose: no hover motion on static content.
    <div className={`rounded-2xl border border-line bg-surface p-5 shadow-card ${className}`}>
      <div className="flex items-center gap-4">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneClasses[tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-soft">{label}</p>
          <p className="truncate text-2xl font-bold tracking-tight tabular-nums text-ink">
            {value}
          </p>
        </div>
      </div>
      {subtext && (
        <p className="mt-3 border-t border-line pt-3 text-xs font-medium text-ink-faint">
          {subtext}
        </p>
      )}
    </div>
  )
}
