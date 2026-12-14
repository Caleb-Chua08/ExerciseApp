import { Link } from 'react-router-dom'
import { ArrowRight, Check, Coins, Flame, ListTodo, Moon, Target } from 'lucide-react'
import BearMascot from '../components/BearMascot'
import Button from '../components/Button'
import FloralSprig from '../components/FloralSprig'
import Greeting from '../components/Greeting'
import StatCard from '../components/StatCard'
import { toISODate } from '../lib/dates'
import { estimateSessionSeconds, GOAL_KG_PER_MONTH, getDaySchedule, KCAL_PER_KG } from '../lib/program'
import { computeMonthKcal, computeStreak, useProgress } from '../lib/progress'

export default function Dashboard() {
  const { progress } = useProgress()
  const todayISO = toISODate(new Date())
  const schedule = getDaySchedule(todayISO, progress.startDate)
  const record = progress.workouts[todayISO]
  const streak = computeStreak(progress)
  const goalKcal = KCAL_PER_KG * GOAL_KG_PER_MONTH
  const monthKcal = computeMonthKcal(progress)
  const goalPct = Math.min(1, monthKcal / goalKcal)

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  const subtitle =
    schedule.kind === 'workout'
      ? `${schedule.exercises.length} exercises · ≈ ${Math.round(
          estimateSessionSeconds(schedule.exercises) / 60,
        )} min on today's plan.`
      : 'No workout today — recovery makes you stronger.'

  return (
    <section className="mx-auto max-w-3xl">
      <div className="animate-rise-in relative overflow-hidden rounded-3xl border border-line bg-surface p-8 shadow-card sm:p-10">
        <FloralSprig className="absolute -right-5 -top-5 h-28 w-28 rotate-[15deg] text-rose-200/80" />
        <FloralSprig className="absolute -bottom-7 -left-7 h-24 w-24 -rotate-[10deg] text-rose-200/60" />

        <div className="relative flex flex-col items-center gap-7 text-center sm:flex-row sm:gap-9 sm:text-left">
          <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-full bg-accent-soft ring-1 ring-line">
            <BearMascot />
          </div>
          <Greeting overline={todayLabel} title={`Ready to move, ${progress.name}?`} subtitle={subtitle} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          icon={Coins}
          label="Coin balance"
          value={String(progress.coins)}
          subtext="1 coin per rep"
          tone="amber"
          className="animate-rise-in [animation-delay:80ms]"
        />
        <StatCard
          icon={Flame}
          label="Current streak"
          value={`${streak} ${streak === 1 ? 'day' : 'days'}`}
          subtext="Consecutive workouts"
          tone="rose"
          className="animate-rise-in [animation-delay:140ms]"
        />
      </div>

      <div className="animate-rise-in mt-4 rounded-2xl border border-line bg-surface p-6 shadow-card [animation-delay:170ms]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Target className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Monthly goal
            </p>
            <p className="mt-0.5 font-bold text-ink">Lose {GOAL_KG_PER_MONTH} kg in 30 days</p>
          </div>
          <span className="text-sm font-semibold tabular-nums text-accent">
            {Math.round(goalPct * 100)}%
          </span>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${goalPct})` }}
          />
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          <span className="font-semibold tabular-nums text-ink">{Math.round(monthKcal)}</span> of{' '}
          <span className="font-semibold tabular-nums text-ink">{goalKcal}</span> kcal burned this
          month. Losing {GOAL_KG_PER_MONTH} kg takes ≈ {goalKcal} kcal of total deficit — train
          daily and pair it with balanced meals.
        </p>
      </div>

      <div className="animate-rise-in mt-6 rounded-2xl border border-line bg-surface p-6 shadow-card [animation-delay:200ms]">
        {schedule.kind === 'workout' ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Today's session
              </p>
              <p className="mt-1 text-xl font-bold text-ink">{schedule.exercises[0]?.exercise}</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                +{schedule.exercises.length - 1} more · ≈{' '}
                {Math.round(estimateSessionSeconds(schedule.exercises) / 60)} min · Week{' '}
                {schedule.week}
              </p>
            </div>
            {record?.completed ? (
              <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent">
                <Check className="h-4 w-4" aria-hidden />
                Completed
              </span>
            ) : (
              <Button to="/workout">
                Start
                <ArrowRight className="h-5 w-5" aria-hidden />
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-canvas text-ink-soft">
                <Moon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  Today
                </p>
                <p className="mt-0.5 font-bold text-ink">Rest day</p>
              </div>
            </div>
            <Button to="/program" variant="secondary">
              <ListTodo className="h-4 w-4" aria-hidden />
              View program
            </Button>
          </div>
        )}
      </div>

      <div className="animate-rise-in mt-4 [animation-delay:240ms]">
        <Link
          to="/program"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors duration-150 hover:text-accent-strong"
        >
          View full program
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>
  )
}
