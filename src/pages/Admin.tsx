import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  CalendarDays,
  Check,
  Coins,
  FileJson,
  Flame,
  Moon,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import Button from '../components/Button'
import StatCard from '../components/StatCard'
import programData from '../data/program.json'
import { addDays, diffInDays, parseISODate, toISODate } from '../lib/dates'
import { GOAL_KG_PER_MONTH, getDaySchedule, KCAL_PER_KG } from '../lib/program'
import { computeMonthKcal, computeStreak, type Progress } from '../lib/progress'
import {
  cacheSnapshot,
  clearCachedSnapshot,
  loadCachedSnapshot,
  parseProgressSnapshot,
  type ProgressSnapshot,
} from '../lib/snapshot'
import { fetchRemoteSnapshots, isSyncConfigured, type RemoteSnapshot } from '../lib/sync'

/** Exercises tracked in seconds (holds) rather than reps — from program.json. */
const timedExercises = new Set(programData.timedExercises as string[])

/** What the dashboard renders — same shape whether loaded from file or sync. */
interface SnapshotData {
  exportedAt: string
  progress: Progress
}

/** How often the admin page polls for her latest upload. */
const REFRESH_INTERVAL_MS = 30_000

function formatDateShort(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function formatClock(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export default function Admin() {
  const syncOn = isSyncConfigured()
  const [fileSnapshot, setFileSnapshot] = useState<ProgressSnapshot | null>(() =>
    loadCachedSnapshot(),
  )
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Live sync: poll every person's row so their latest uploads show up
  // without anyone touching anything. A manually loaded file takes precedence
  // until cleared, so old exports can still be inspected while sync runs.
  const [people, setPeople] = useState<RemoteSnapshot[]>([])
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const refresh = useCallback(async () => {
    if (!syncOn) return
    setRefreshing(true)
    try {
      const result = await fetchRemoteSnapshots()
      setPeople(result)
      setSyncError(null)
      setFetchedAt(Date.now())
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not reach the sync server.')
    } finally {
      setRefreshing(false)
    }
  }, [syncOn])

  useEffect(() => {
    if (!syncOn) return
    void refresh()
    const id = window.setInterval(() => {
      void refresh()
    }, REFRESH_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [refresh, syncOn])

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed = parseProgressSnapshot(await file.text())
      setFileSnapshot(parsed)
      cacheSnapshot(parsed)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.')
    }
  }

  const handleClearFile = () => {
    clearCachedSnapshot()
    setFileSnapshot(null)
    setError(null)
  }

  const loadFile = () => fileInputRef.current?.click()
  const selected = people.find((p) => p.name === selectedPerson) ?? people[0] ?? null
  const shown: SnapshotData | null = fileSnapshot ?? selected

  return (
    <section className="mx-auto max-w-4xl">
      <div className="animate-rise-in">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Progress admin</h1>
        <p className="mt-2 text-ink-soft">
          {syncOn
            ? 'Live view of her progress — updates automatically after every workout.'
            : 'Track her journey — load the progress file she exports from the app.'}
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {/* One tab per person sharing the device pair — names come from the
          first-run prompt on each device. */}
      {!fileSnapshot && people.length > 0 && (
        <div className="animate-rise-in mt-4 flex flex-wrap gap-2 [animation-delay:50ms]">
          {people.map((person) => (
            <button
              key={person.name}
              type="button"
              onClick={() => setSelectedPerson(person.name)}
              className={`rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                selected?.name === person.name
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-ink-soft hover:bg-canvas hover:text-ink'
              }`}
            >
              {person.name}
            </button>
          ))}
        </div>
      )}

      {shown ? (
        <>
          {syncOn && (
            <SyncBar
              fetchedAt={fetchedAt}
              refreshing={refreshing}
              error={syncError}
              hasFileOverride={Boolean(fileSnapshot)}
              peopleCount={fileSnapshot ? 0 : people.length}
              onRefresh={() => {
                void refresh()
              }}
              onLoadFile={loadFile}
              onClearFile={handleClearFile}
            />
          )}
          <SnapshotView
            data={shown}
            actions={
              syncOn ? undefined : (
                <>
                  <Button variant="secondary" size="sm" onClick={loadFile}>
                    <Upload className="h-4 w-4" aria-hidden />
                    Load another
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleClearFile}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Clear
                  </Button>
                </>
              )
            }
          />
        </>
      ) : syncOn ? (
        <div className="animate-rise-in mt-8 flex flex-col items-center rounded-2xl border border-line bg-surface p-10 text-center shadow-card [animation-delay:80ms]">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Activity className="h-7 w-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">Live sync is on</h2>
          <p className="mt-2 max-w-md text-sm text-ink-soft">
            Waiting for the first upload — each person appears here as a tab within seconds of
            naming themselves, or of their next workout.
          </p>
          <ul className="mt-4 max-w-md list-inside list-disc text-left text-xs text-ink-faint">
            <li>Both phones must run the latest version — hard-refresh the page to be sure.</li>
            <li>
              She entered her name on <span className="font-semibold">her</span> device (Shop →
              bottom shows "Switch person (name)").
            </li>
            <li>
              Still nothing? Have her open Shop → "Save progress file" and load the JSON here —
              that always works.
            </li>
          </ul>
          <Button className="mt-6" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
            Refresh now
          </Button>
          <Button variant="ghost" size="sm" className="mt-2" onClick={loadFile}>
            <Upload className="h-4 w-4" aria-hidden />
            Or load a JSON file
          </Button>
          {(error ?? syncError) && (
            <p className="mt-4 rounded-lg bg-rose-50 px-4 py-2 text-sm font-medium text-rose-600">
              {error ?? syncError}
            </p>
          )}
        </div>
      ) : (
        <div className="animate-rise-in mt-8 flex flex-col items-center rounded-2xl border border-line bg-surface p-10 text-center shadow-card [animation-delay:80ms]">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
            <FileJson className="h-7 w-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">Load a progress file</h2>
          <p className="mt-2 max-w-md text-sm text-ink-soft">
            On her phone: <span className="font-semibold text-ink">Reward shop → Save progress file</span>.
            Send the JSON over however you like, then choose it here — coins, streak and the full
            workout history are all inside.
          </p>
          <p className="mt-2 max-w-md text-xs text-ink-faint">
            Tip: automatic live sync is available — paste your Supabase values into
            src/lib/syncConfig.ts and this page updates by itself.
          </p>
          <Button className="mt-6" onClick={loadFile}>
            <Upload className="h-5 w-5" aria-hidden />
            Choose JSON file
          </Button>
          {error && (
            <p className="mt-4 rounded-lg bg-rose-50 px-4 py-2 text-sm font-medium text-rose-600">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

interface SyncBarProps {
  fetchedAt: number | null
  refreshing: boolean
  error: string | null
  hasFileOverride: boolean
  peopleCount: number
  onRefresh: () => void
  onLoadFile: () => void
  onClearFile: () => void
}

function SyncBar({
  fetchedAt,
  refreshing,
  error,
  hasFileOverride,
  peopleCount,
  onRefresh,
  onLoadFile,
  onClearFile,
}: SyncBarProps) {
  return (
    <div className="animate-rise-in mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-card [animation-delay:40ms] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Live sync on</p>
          <p className="text-xs text-ink-faint">
            Auto-refreshes every 30 s
            {peopleCount > 0 ? ` · ${peopleCount} ${peopleCount === 1 ? 'person' : 'people'} synced` : ''}
            {fetchedAt ? ` · last fetched ${formatClock(fetchedAt)}` : ''}
            {hasFileOverride ? ' · showing a loaded file' : ''}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
          Refresh
        </Button>
        <Button variant="ghost" size="sm" onClick={onLoadFile}>
          <Upload className="h-4 w-4" aria-hidden />
          JSON file
        </Button>
        {hasFileOverride && (
          <Button variant="ghost" size="sm" onClick={onClearFile}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Clear file
          </Button>
        )}
      </div>
      {error && <p className="text-sm font-medium text-rose-600 sm:basis-full">{error}</p>}
    </div>
  )
}

interface SnapshotViewProps {
  data: SnapshotData
  /** Optional buttons rendered beside the "Exported …" meta line. */
  actions?: ReactNode
}

function SnapshotView({ data, actions }: SnapshotViewProps) {
  const progress = data.progress
  const todayISO = toISODate(new Date())
  const streak = computeStreak(progress)
  const monthKcal = computeMonthKcal(progress)
  const goalKcal = KCAL_PER_KG * GOAL_KG_PER_MONTH
  const goalPct = Math.min(1, monthKcal / goalKcal)

  const records = Object.entries(progress.workouts).sort((a, b) => b[0].localeCompare(a[0]))
  const completedDays = records.filter(([, rec]) => rec.completed).length
  const totalReps = records.reduce((sum, [, rec]) => sum + rec.reps, 0)
  const totalKcal = records.reduce((sum, [, rec]) => sum + rec.kcal, 0)

  // Per-exercise lifetime totals, largest first. Timed exercises hold seconds.
  const byExercise = new Map<string, { total: number; sessions: number }>()
  for (const [, rec] of records) {
    for (const [name, count] of Object.entries(rec.counts)) {
      const entry = byExercise.get(name) ?? { total: 0, sessions: 0 }
      entry.total += count
      entry.sessions += 1
      byExercise.set(name, entry)
    }
  }
  const exerciseRows = [...byExercise.entries()].sort((a, b) => b[1].total - a[1].total)

  // Last 7 calendar days as done / missed / rest chips, today outlined.
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const iso = toISODate(addDays(new Date(), -(6 - i)))
    const schedule = getDaySchedule(iso, progress.startDate)
    const rec = progress.workouts[iso]
    return {
      iso,
      label: parseISODate(iso).toLocaleDateString('en-US', { weekday: 'narrow' }),
      state: rec?.completed ? 'done' : schedule.kind === 'workout' ? 'missed' : 'rest',
      isToday: iso === todayISO,
    }
  })

  const exportedLabel = new Date(data.exportedAt).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const exportedDaysAgo = diffInDays(todayISO, toISODate(new Date(data.exportedAt)))
  const recent = records.slice(0, 14)

  return (
    <>
      <div className="animate-rise-in mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-card [animation-delay:60ms] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <FileJson className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">
              {progress.name ? `${progress.name} — ` : ''}Last update {exportedLabel}
            </p>
            <p className="text-xs text-ink-faint">
              Program started {formatDateShort(progress.startDate)} ·{' '}
              {exportedDaysAgo === 0
                ? 'today'
                : `${exportedDaysAgo} day${exportedDaysAgo === 1 ? '' : 's'} ago`}
            </p>
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          icon={Coins}
          label="Coin balance"
          value={progress.coins.toLocaleString()}
          subtext="1 coin per rep — spendable in the shop"
          tone="amber"
          className="animate-rise-in [animation-delay:100ms]"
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

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          icon={Activity}
          label="Kcal this month"
          value={`${Math.round(monthKcal).toLocaleString()} / ${goalKcal.toLocaleString()}`}
          subtext={`${Math.round(goalPct * 100)}% of the ${GOAL_KG_PER_MONTH} kg monthly goal`}
          tone="rose"
          className="animate-rise-in [animation-delay:170ms]"
        />
        <StatCard
          icon={CalendarDays}
          label="Workouts completed"
          value={completedDays.toLocaleString()}
          subtext={`${totalReps.toLocaleString()} total reps · ${Math.round(totalKcal).toLocaleString()} kcal all time`}
          tone="amber"
          className="animate-rise-in [animation-delay:190ms]"
        />
      </div>

      <div className="animate-rise-in mt-4 rounded-2xl border border-line bg-surface p-6 shadow-card [animation-delay:210ms]">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          Last 7 days
        </p>
        <div className="mt-4 flex justify-between gap-2">
          {last7.map((day) => (
            <div
              key={day.iso}
              className={`flex flex-1 flex-col items-center gap-1.5 rounded-xl py-2 ${
                day.isToday ? 'ring-1 ring-line' : ''
              }`}
            >
              <span className="text-xs font-medium text-ink-faint">{day.label}</span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  day.state === 'done'
                    ? 'bg-accent-soft text-accent'
                    : day.state === 'missed'
                      ? 'bg-rose-50 text-rose-400'
                      : 'bg-canvas text-ink-faint'
                }`}
                title={
                  day.state === 'done' ? 'Completed' : day.state === 'missed' ? 'Missed' : 'Rest day'
                }
              >
                {day.state === 'done' ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : day.state === 'missed' ? (
                  <X className="h-4 w-4" aria-hidden />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden />
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="animate-rise-in mt-4 grid grid-cols-1 gap-4 [animation-delay:230ms] lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            All-time by exercise
          </p>
          {exerciseRows.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">No workouts recorded yet.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">
              {exerciseRows.map(([name, stats]) => (
                <li key={name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-ink">{name}</span>
                  <span className="shrink-0 tabular-nums text-ink-soft">
                    <span className="font-semibold text-ink">{stats.total.toLocaleString()}</span>{' '}
                    {timedExercises.has(name) ? 's' : 'reps'} · {stats.sessions}{' '}
                    session{stats.sessions === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Recent history
          </p>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-ink-soft">No workouts recorded yet.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">
              {recent.map(([iso, rec]) => {
                const schedule = getDaySchedule(iso, progress.startDate)
                const dayLabel =
                  schedule.kind === 'workout'
                    ? `Day ${schedule.dayNumber} · Week ${schedule.week}`
                    : schedule.kind === 'rest'
                      ? 'Rest day'
                      : '—'
                return (
                  <li key={iso} className="flex items-center gap-3 text-sm">
                    <span className="w-14 shrink-0 font-medium text-ink">{formatDateShort(iso)}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-soft">{dayLabel}</span>
                    <span className="shrink-0 tabular-nums text-ink-soft">
                      {rec.reps.toLocaleString()} · {Math.round(rec.kcal)} kcal
                    </span>
                    {rec.completed ? (
                      <Check className="h-4 w-4 shrink-0 text-accent" aria-label="Completed" />
                    ) : (
                      <span className="w-4 shrink-0" aria-hidden />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}
