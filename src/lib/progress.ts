import { useCallback, useState } from 'react'
import { addDays, toISODate } from './dates'
import { getDaySchedule } from './program'
import { queueRemoteSync } from './sync'

/**
 * Progress persistence for a single user on static hosting: the state is
 * serialized as JSON into localStorage (a static site cannot write files on
 * the server, so localStorage is the appropriate store here).
 *
 * The key is versioned — bumping it (v1 → v2) abandons old data wholesale,
 * which wiped the sessions saved while rep detection was being calibrated.
 */
const STORAGE_KEY = 'exercise-buddy:progress:v2'

export interface WorkoutRecord {
  reps: number
  /** Estimated kcal burned for this session (MET-based, see program.ts). */
  kcal: number
  completed: boolean
  completedAt: string
  /** Per-exercise counts, so a half-finished session can be resumed. */
  counts: Record<string, number>
}

export interface Progress {
  version: 1
  /** ISO date (YYYY-MM-DD) the program started — day 1 of the schedule. */
  startDate: string
  coins: number
  /** Keyed by ISO date. */
  workouts: Record<string, WorkoutRecord>
}

function createInitialProgress(): Progress {
  return { version: 1, startDate: toISODate(new Date()), coins: 0, workouts: {} }
}

export function loadProgress(): Progress {
  if (typeof window === 'undefined') return createInitialProgress()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialProgress()
    const parsed = JSON.parse(raw) as Progress
    if (parsed.version !== 1 || typeof parsed.startDate !== 'string') {
      return createInitialProgress()
    }
    // Legacy records predate the kcal/counts fields — default them.
    const workouts: Record<string, WorkoutRecord> = {}
    for (const [iso, rec] of Object.entries(parsed.workouts ?? {})) {
      workouts[iso] = { ...rec, kcal: rec.kcal ?? 0, counts: rec.counts ?? {} }
    }
    return { ...parsed, workouts }
  } catch {
    return createInitialProgress()
  }
}

function saveProgress(progress: Progress): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
}

export function useProgress() {
  const [progress, setProgress] = useState<Progress>(loadProgress)

  const update = useCallback((mutate: (prev: Progress) => Progress) => {
    setProgress((prev) => {
      const next = mutate(prev)
      saveProgress(next)
      // Fire-and-forget remote sync — no-ops until syncConfig.ts is filled in.
      // Lives beside saveProgress for the same reason: every change persists.
      queueRemoteSync(next)
      return next
    })
  }, [])

  /**
   * Saves a session. Called after every count so progress survives leaving
   * mid-workout (tab close, navigation); banks 1 coin per new rep and stores
   * per-exercise counts so the session can be resumed exactly where it stopped.
   */
  const recordWorkout = useCallback(
    (date: string, counts: Record<string, number>, kcal: number, completed: boolean) => {
      update((p) => {
        const reps = Object.values(counts).reduce((sum, n) => sum + n, 0)
        const prevReps = p.workouts[date]?.reps ?? 0
        const delta = Math.max(0, reps - prevReps)
        return {
          ...p,
          coins: p.coins + delta,
          workouts: {
            ...p.workouts,
            [date]: {
              reps,
              kcal,
              completed,
              completedAt: new Date().toISOString(),
              counts,
            },
          },
        }
      })
    },
    [update],
  )

  /** Erases everything — workouts, coins, streak and start date — and saves. */
  const resetProgress = useCallback(() => {
    const fresh = createInitialProgress()
    setProgress(fresh)
    saveProgress(fresh)
  }, [])

  return { progress, recordWorkout, resetProgress }
}

/** Total estimated kcal recorded within the calendar month of `today`. */
export function computeMonthKcal(progress: Progress, today = new Date()): number {
  const prefix = toISODate(today).slice(0, 7)
  return Object.entries(progress.workouts).reduce(
    (sum, [iso, rec]) => (iso.startsWith(prefix) ? sum + rec.kcal : sum),
    0,
  )
}

/** Consecutive completed workout days, ignoring rest days. Today (if not yet
 *  done) does not break the streak. */
export function computeStreak(progress: Progress, today = new Date()): number {
  const todayISO = toISODate(today)
  let streak = 0
  let cursor = new Date(today)

  for (let i = 0; i < 365; i++) {
    const iso = toISODate(cursor)
    const schedule = getDaySchedule(iso, progress.startDate)

    if (schedule.kind === 'workout') {
      if (progress.workouts[iso]?.completed) {
        streak++
      } else if (iso !== todayISO) {
        break
      }
    }

    cursor = addDays(cursor, -1)
  }

  return streak
}
