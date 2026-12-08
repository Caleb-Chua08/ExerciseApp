import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  History,
  Minus,
  Moon,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react'
import Button from '../components/Button'
import CameraTracker from '../components/CameraTracker'
import BearDemo from '../components/BearDemo'
import { parseISODate, toISODate } from '../lib/dates'
import { estimateSessionSeconds, getDaySchedule, getKcalPerUnit } from '../lib/program'
import { useProgress } from '../lib/progress'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function formatDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export default function Workout() {
  const [searchParams] = useSearchParams()
  const requested = searchParams.get('date')
  const date = requested && ISO_DATE_PATTERN.test(requested) ? requested : toISODate(new Date())
  // Keyed by date so switching days resets the session state.
  return <WorkoutSession key={date} date={date} />
}

function WorkoutSession({ date }: { date: string }) {
  const { progress, recordWorkout } = useProgress()
  const navigate = useNavigate()
  const schedule = getDaySchedule(date, progress.startDate)
  const record = progress.workouts[date]
  const todayISO = toISODate(new Date())
  const isFuture = date > todayISO
  const isToday = date === todayISO

  const exercises = schedule.kind === 'workout' ? schedule.exercises : []
  const exerciseCount = exercises.length
  // Counts per exercise, keyed by exercise name (unique within a day).
  // Resumes from the saved record so a half-finished session continues where
  // it stopped, opening on the first exercise that is not yet at target.
  const [counts, setCounts] = useState<Record<string, number>>(() => record?.counts ?? {})
  const [index, setIndex] = useState(() => {
    const saved = record?.counts
    if (!saved) return 0
    const firstIncomplete = exercises.findIndex((e) => (saved[e.exercise] ?? 0) < e.target)
    return firstIncomplete === -1 ? 0 : firstIncomplete
  })
  // The bear demonstrates every exercise before its camera tracking starts.
  const [sessionStarted, setSessionStarted] = useState(false)
  // Index of the exercise whose demo is on screen, or null while tracking.
  const [demoIndex, setDemoIndex] = useState<number | null>(null)

  const current = exercises[index]
  const currentCount = current ? (counts[current.exercise] ?? 0) : 0
  const currentReached = current ? currentCount >= current.target : false
  const isLast = index >= exerciseCount - 1
  const next = !isLast ? exercises[index + 1] : undefined
  const totalReps = Object.values(counts).reduce((sum, n) => sum + n, 0)
  const kcalBurned = exercises.reduce(
    (sum, e) => sum + (counts[e.exercise] ?? 0) * getKcalPerUnit(e.exercise),
    0,
  )
  const doneCount = exercises.filter((e) => (counts[e.exercise] ?? 0) >= e.target).length
  const allReached = exerciseCount > 0 && doneCount === exerciseCount

  const bumpCurrent = (delta: number) => {
    if (!current) return
    const name = current.exercise
    setCounts((c) => ({ ...c, [name]: Math.max(0, (c[name] ?? 0) + delta) }))
  }

  // Auto-advance to the next exercise shortly after hitting its target —
  // through that exercise's bear demo, which gates its tracking.
  useEffect(() => {
    if (!currentReached || isLast) return
    const timer = window.setTimeout(() => {
      const nextIdx = Math.min(index + 1, exerciseCount - 1)
      setIndex(nextIdx)
      setDemoIndex(nextIdx)
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [currentReached, isLast, index, exerciseCount])

  // Auto-save: persist after every count so leaving mid-session (closing the
  // tab, navigating away, a crash) never loses progress. Coins bank
  // incrementally via the delta logic in recordWorkout.
  const hasSavedRef = useRef(false)
  useEffect(() => {
    if (schedule.kind !== 'workout') return
    if (totalReps === 0 && !hasSavedRef.current) return
    hasSavedRef.current = true
    recordWorkout(date, counts, Math.round(kcalBurned * 10) / 10, allReached)
  }, [counts, kcalBurned, allReached, date, schedule.kind, recordWorkout, totalReps])

  const handleFinish = () => {
    if (schedule.kind === 'workout' && (totalReps > 0 || record)) {
      recordWorkout(date, counts, Math.round(kcalBurned * 10) / 10, allReached)
    }
    navigate('/')
  }

  if (schedule.kind === 'unscheduled' || schedule.kind === 'rest') {
    return (
      <section className="mx-auto max-w-3xl">
        <BackLink />
        <div className="animate-rise-in mt-4 flex flex-col items-center rounded-2xl border border-line bg-surface p-10 text-center shadow-card">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-ink-soft">
            <Moon className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="mt-4 text-xl font-bold text-ink">Rest day</h1>
          <p className="mt-1 max-w-xs text-ink-soft">
            {schedule.kind === 'rest'
              ? 'No workout scheduled — recovery makes you stronger.'
              : 'This day is before your program started.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button to="/">Back to dashboard</Button>
            <Button to="/program" variant="secondary">
              View program
            </Button>
          </div>
        </div>
      </section>
    )
  }

  if (isFuture) {
    return (
      <section className="mx-auto max-w-3xl">
        <BackLink />
        <div className="animate-rise-in mt-4 flex flex-col items-center rounded-2xl border border-line bg-surface p-8 text-center shadow-card sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Bear demo
          </p>
          <BearDemo exercise={schedule.exercises[0]?.exercise ?? 'Squats'} />
          <h1 className="mt-3 text-xl font-bold text-ink">{exerciseCount}-exercise circuit</h1>
          <p className="mt-1 text-ink-soft">
            ≈ {Math.round(estimateSessionSeconds(schedule.exercises) / 60)} min · scheduled for{' '}
            {formatDate(date)}
          </p>
          <div className="mt-6">
            <Button size="lg" disabled>
              Not available yet
            </Button>
          </div>
        </div>
      </section>
    )
  }

  if (record?.completed) {
    return (
      <section className="mx-auto max-w-3xl">
        <BackLink />
        <div className="animate-rise-in mt-4 flex flex-col items-center rounded-2xl border border-line bg-surface p-10 text-center shadow-card">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Check className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="mt-4 text-xl font-bold text-ink">Workout complete</h1>
          <p className="mt-1 text-ink-soft">
            {record.reps} counted · {Math.round(record.kcal)} kcal burned · +{record.reps} coins
            earned
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button to="/">Back to dashboard</Button>
            <Button to="/program" variant="secondary">
              View program
            </Button>
          </div>
        </div>
      </section>
    )
  }

  // Bear demo: plays before the session starts, on any workout day (today,
  // make-up days, and future previews). The camera only opens after it.
  if (!sessionStarted) {
    const demoExercise = current ?? exercises[0]
    return (
      <section className="mx-auto max-w-3xl">
        <BackLink />

        <div className="animate-rise-in mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            {isToday ? "Today's circuit" : formatDate(date)}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {exerciseCount}-exercise circuit
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
            <Timer className="h-4 w-4" aria-hidden />
            ≈ {Math.round(estimateSessionSeconds(exercises) / 60)} min · Week {schedule.week}
          </p>
          {record && record.reps > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
              <History className="h-3.5 w-3.5" aria-hidden />
              Resumed — {record.reps} {record.reps === 1 ? 'rep' : 'reps'} already counted
            </p>
          )}
        </div>

        <div className="animate-rise-in mt-6 flex flex-col items-center rounded-2xl border border-line bg-surface p-8 shadow-card [animation-delay:80ms] sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Bear demo
          </p>
          <BearDemo exercise={demoExercise?.exercise ?? 'Squats'} />
          <p className="mt-3 text-center text-lg font-bold text-ink">
            {demoExercise?.exercise}
          </p>
          <p className="mt-1 max-w-xs text-center text-sm text-ink-soft">
            {demoExercise?.target} {demoExercise?.unit === 'seconds' ? 'seconds' : 'reps'} — watch
            the bear do it first, then follow along on camera.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={() => setSessionStarted(true)}>
              Start workout
              <Play className="h-5 w-5" aria-hidden />
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setSessionStarted(true)}>
              Skip demo
            </Button>
          </div>
        </div>
      </section>
    )
  }

  // Active circuit session
  const target = current.target
  const demoExercise = demoIndex !== null ? exercises[demoIndex] : null
  const unit = current.unit
  const step = unit === 'seconds' ? 5 : 1
  const pct = Math.min(1, currentCount / (target || 1))
  const sessionMinutes = Math.round(estimateSessionSeconds(exercises) / 60)

  return (
    <section className="mx-auto max-w-3xl">
      <BackLink />

      <div className="animate-rise-in mt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          {isToday ? "Today's circuit" : formatDate(date)}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {exerciseCount}-exercise circuit
        </h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
          <Timer className="h-4 w-4" aria-hidden />
          ≈ {sessionMinutes} min · Week {schedule.week}
        </p>
        {record && record.reps > 0 && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
            <History className="h-3.5 w-3.5" aria-hidden />
            Resumed — {record.reps} {record.reps === 1 ? 'rep' : 'reps'} already counted
          </p>
        )}
      </div>

      {/* Circuit pills: tap to jump between exercises */}
      <div className="animate-rise-in mt-5 flex gap-2 overflow-x-auto pb-1 [animation-delay:60ms]">
        {exercises.map((e, i) => {
          const count = counts[e.exercise] ?? 0
          const done = count >= e.target
          const active = i === index
          return (
            <button
              key={e.exercise}
              type="button"
              onClick={() => {
                setIndex(i)
                setDemoIndex(i)
              }}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors duration-150 ${
                done
                  ? 'border-accent/30 bg-accent-soft text-accent'
                  : active
                    ? 'border-ink/30 bg-surface text-ink shadow-card'
                    : 'border-line bg-surface text-ink-soft hover:border-line-strong'
              }`}
            >
              {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
              {e.exercise}
              <span className="text-xs font-bold tabular-nums opacity-70">
                {Math.min(count, e.target)}/{e.target}
                {e.unit === 'seconds' ? 's' : ''}
              </span>
            </button>
          )
        })}
      </div>

      {/* Camera tracks the current exercise; counting pauses while the demo
          overlay is up or once the target is hit. The tracker stays mounted
          under the overlay so the model and camera don't reload. */}
      <div className="relative mt-6">
        <CameraTracker
          exercise={current.exercise}
          unit={unit}
          paused={currentReached || demoIndex !== null}
          onRep={() => bumpCurrent(1)}
          onSecond={() => bumpCurrent(1)}
        />
        {demoExercise && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 overflow-y-auto rounded-2xl border border-line bg-surface/95 p-6 text-center shadow-card backdrop-blur-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Bear demo
            </p>
            <BearDemo exercise={demoExercise.exercise} />
            <p className="mt-1 text-lg font-bold text-ink">{demoExercise.exercise}</p>
            <p className="max-w-xs text-sm text-ink-soft">
              {demoExercise.target} {demoExercise.unit === 'seconds' ? 'seconds' : 'reps'} — watch
              the bear, then follow along on camera.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button onClick={() => setDemoIndex(null)}>
                Start
                <Play className="h-4 w-4" aria-hidden />
              </Button>
              <Button variant="ghost" onClick={() => setDemoIndex(null)}>
                Skip demo
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="animate-rise-in mt-6 flex flex-col items-center rounded-2xl border border-line bg-surface p-8 shadow-card [animation-delay:100ms] sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          Exercise {index + 1} of {exerciseCount}
        </p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-ink">{current.exercise}</h2>

        <p className="mt-5 flex items-baseline gap-2 tabular-nums">
          <span
            key={currentCount}
            className="animate-tick inline-block text-7xl font-bold leading-none tracking-tight text-ink sm:text-8xl"
          >
            {currentCount}
          </span>
          <span className="text-2xl font-medium text-ink-faint">
            / {target}
            {unit === 'seconds' ? 's' : ''}
          </span>
        </p>
        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          {unit}
        </p>

        <div className="mt-6 h-2 w-full max-w-sm overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${pct})` }}
          />
        </div>

        <div className="mt-8 flex items-center gap-3">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => bumpCurrent(-step)}
            disabled={currentCount === 0}
            aria-label={unit === 'seconds' ? 'Remove five seconds' : 'Remove one rep'}
          >
            <Minus className="h-5 w-5" aria-hidden />
          </Button>
          <Button size="xl" onClick={() => bumpCurrent(step)} className="min-w-52">
            {currentReached ? <Check className="h-5 w-5" aria-hidden /> : null}
            {unit === 'seconds' ? '+5 sec' : 'Count rep'}
          </Button>
        </div>

        <p className={`mt-5 text-sm font-medium ${currentReached ? 'text-accent' : 'text-ink-soft'}`}>
          {currentReached
            ? isLast
              ? 'All exercises done! Finish to bank your coins.'
              : `Target hit! Up next: ${next?.exercise}…`
            : `${unit === 'seconds' ? 'Hold time' : 'Reps'} count automatically on camera`}
        </p>

        {!isLast && (
          <Button
            variant="secondary"
            size="md"
            className="mt-5"
            onClick={() => {
              const nextIdx = Math.min(index + 1, exerciseCount - 1)
              setIndex(nextIdx)
              setDemoIndex(nextIdx)
            }}
          >
            Skip to {next?.exercise}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        )}

        <Button variant="ghost" size="md" className="mt-5" onClick={() => setDemoIndex(index)}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          Bear demo
        </Button>
      </div>

      <div className="animate-rise-in mt-6 flex flex-col items-center gap-3 [animation-delay:140ms]">
        <p className="text-sm font-medium tabular-nums text-ink-soft">
          {doneCount}/{exerciseCount} exercises · {totalReps} counted · ≈ {Math.round(kcalBurned)}{' '}
          kcal
        </p>
        <Button variant="secondary" size="lg" onClick={handleFinish}>
          Finish
          <Check className="h-5 w-5" aria-hidden />
        </Button>
        <p className="text-xs text-ink-faint">
          Progress saves automatically — leave anytime and pick up where you left off.
        </p>
      </div>
    </section>
  )
}

function BackLink() {
  return (
    <Link
      to="/program"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors duration-150 hover:text-ink"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Program
    </Link>
  )
}
