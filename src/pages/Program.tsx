import { Link } from 'react-router-dom'
import { Check, ChevronRight, Moon } from 'lucide-react'
import { addDays, parseISODate, toISODate } from '../lib/dates'
import { CYCLE_LENGTH_DAYS, CYCLE_WEEKS, getDaySchedule } from '../lib/program'
import { useProgress } from '../lib/progress'

const WEEK_DELAYS = ['', '[animation-delay:60ms]', '[animation-delay:120ms]', '[animation-delay:180ms]'] as const

export default function ProgramPage() {
  const { progress } = useProgress()
  const today = new Date()
  const todayISO = toISODate(today)

  // Show the full 28-day cycle that contains today, so the whole plan —
  // and how difficulty ramps up week by week — is visible at a glance.
  const todaySchedule = getDaySchedule(todayISO, progress.startDate)
  const todayDayNumber = todaySchedule.kind === 'unscheduled' ? 1 : todaySchedule.dayNumber
  const cycleIndex = Math.floor((todayDayNumber - 1) / CYCLE_LENGTH_DAYS)
  const cycleStartDay = cycleIndex * CYCLE_LENGTH_DAYS + 1
  const cycleStartDate = addDays(parseISODate(progress.startDate), cycleStartDay - 1)
  const baseWeek = cycleIndex * CYCLE_WEEKS + 1
  const days = Array.from({ length: CYCLE_LENGTH_DAYS }, (_, i) => addDays(cycleStartDate, i))
  const weeks = Array.from({ length: CYCLE_WEEKS }, (_, w) => days.slice(w * 7, w * 7 + 7))

  const renderRow = (date: Date) => {
    const iso = toISODate(date)
    const schedule = getDaySchedule(iso, progress.startDate)
    const record = progress.workouts[iso]
    const isToday = iso === todayISO
    const isPast = iso < todayISO
    const completed = record?.completed ?? false
    const inProgress = !completed && (record?.reps ?? 0) > 0
    const missed = isPast && !completed && !inProgress

    const dateColumn = (
      <div className="w-16 shrink-0 sm:w-20">
        <p className={`text-sm font-bold ${isToday ? 'text-accent' : 'text-ink'}`}>
          {isToday ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' })}
        </p>
        <p className="text-[11px] font-medium tabular-nums text-ink-faint">
          {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </p>
      </div>
    )

    if (schedule.kind !== 'workout') {
      return (
        <div
          key={iso}
          className={`flex items-center gap-3 rounded-2xl border p-4 sm:gap-4 ${
            isToday ? 'border-accent/40 bg-accent-soft/50' : 'border-transparent bg-surface/50'
          }`}
        >
          {dateColumn}
          <div className="flex items-center gap-2 text-sm text-ink-faint">
            <Moon className="h-4 w-4" aria-hidden />
            Rest day
          </div>
        </div>
      )
    }

    const badge = completed ? (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent">
        <Check className="h-3.5 w-3.5" aria-hidden />
        Done
      </span>
    ) : inProgress ? (
      <span className="inline-flex shrink-0 items-center rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold tabular-nums text-amber-600">
        {record?.reps} done
      </span>
    ) : missed ? (
      <span className="inline-flex shrink-0 items-center rounded-lg bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink-faint">
        Missed
      </span>
    ) : null

    return (
      <Link
        key={iso}
        to={`/workout?date=${iso}`}
        aria-label={`${schedule.exercises.map((e) => e.exercise).join(', ')}${
          completed ? ' (completed)' : inProgress ? ' (in progress)' : ''
        }`}
        className={`flex items-center gap-3 rounded-2xl border p-4 transition-colors duration-150 sm:gap-4 ${
          isToday
            ? 'border-accent/40 bg-accent-soft/50'
            : 'border-line bg-surface hover:border-line-strong'
        }`}
      >
        {dateColumn}
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {schedule.exercises.map((e) => (
            <span
              key={e.exercise}
              className="rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-ink"
            >
              {e.exercise} · {e.target}
              {e.unit === 'seconds' ? 's' : ''}
            </span>
          ))}
        </div>
        {badge ?? <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden />}
      </Link>
    )
  }

  return (
    <section className="mx-auto max-w-3xl">
      <div className="animate-rise-in flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Program</h1>
          <p className="mt-2 text-ink-soft">Your day-by-day plan — every week gets a little harder.</p>
        </div>
        {cycleIndex > 0 && (
          <span className="w-fit rounded-full bg-accent-soft px-4 py-2 text-xs font-semibold text-accent">
            Cycle {cycleIndex + 1}
          </span>
        )}
      </div>

      <div className="mt-8 space-y-8">
        {weeks.map((weekDays, w) => (
          <div key={w} className={`animate-rise-in ${WEEK_DELAYS[w] ?? ''}`}>
            <h2 className="mb-3 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-faint">
              Week {baseWeek + w}
              <span className="h-px flex-1 bg-line" aria-hidden />
            </h2>
            <div className="space-y-2">
              {weekDays.map(renderRow)}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-8 text-center text-xs font-medium text-ink-faint">
        After week {CYCLE_WEEKS}, the cycle repeats — adding +2 reps / +10 sec to every exercise
        each round.
      </p>
    </section>
  )
}
