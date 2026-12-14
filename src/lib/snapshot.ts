/**
 * Progress snapshots: the bridge between two devices without a backend.
 *
 * Her device exports the full progress state as a versioned JSON file
 * (downloadProgressSnapshot). The file is shared over any channel — WhatsApp,
 * AirDrop, email — and opened on the admin device via /admin, where
 * parseProgressSnapshot validates it before anything is rendered. The last
 * accepted snapshot is cached in localStorage so reloading /admin doesn't
 * require re-choosing the file.
 */
import { toISODate } from './dates'
import type { Progress } from './progress'

export const SNAPSHOT_FORMAT = 'exercise-buddy-snapshot'
export const SNAPSHOT_VERSION = 1

const CACHE_KEY = 'exercise-buddy:admin:snapshot'

export interface ProgressSnapshot {
  format: typeof SNAPSHOT_FORMAT
  version: number
  /** ISO timestamp of when the file was exported. */
  exportedAt: string
  progress: Progress
}

/** Serializes progress into the pretty-printed JSON written to the file. */
export function serializeSnapshot(progress: Progress): string {
  const snapshot: ProgressSnapshot = {
    format: SNAPSHOT_FORMAT,
    version: SNAPSHOT_VERSION,
    exportedAt: new Date().toISOString(),
    progress,
  }
  return JSON.stringify(snapshot, null, 2)
}

/** Triggers a browser download of the progress snapshot JSON file. */
export function downloadProgressSnapshot(progress: Progress): void {
  const blob = new Blob([serializeSnapshot(progress)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `exercise-buddy-progress-${toISODate(new Date())}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

/** Parses and validates snapshot text; throws Error with a friendly message. */
export function parseProgressSnapshot(text: string): ProgressSnapshot {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Unexpected file contents.')
  }
  const raw = parsed as Record<string, unknown>
  if (raw.format !== SNAPSHOT_FORMAT) {
    throw new Error('This is not an Exercise Buddy progress file.')
  }
  if (raw.version !== SNAPSHOT_VERSION) {
    throw new Error(`Unsupported snapshot version (${String(raw.version)}).`)
  }
  return {
    format: SNAPSHOT_FORMAT,
    version: SNAPSHOT_VERSION,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date(0).toISOString(),
    progress: normalizeProgress(raw.progress),
  }
}

/**
 * Normalizes an embedded progress object (from a snapshot file or the sync
 * table), defaulting legacy/missing fields. Exported for the sync reader.
 */
export function normalizeProgress(rawProgress: unknown): Progress {
  if (typeof rawProgress !== 'object' || rawProgress === null) {
    throw new Error('The snapshot contains no progress data.')
  }
  const raw = rawProgress as Record<string, unknown>
  if (typeof raw.startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.startDate)) {
    throw new Error('The snapshot is missing a valid program start date.')
  }
  if (typeof raw.coins !== 'number' || !Number.isFinite(raw.coins)) {
    throw new Error('The snapshot is missing a valid coin balance.')
  }
  const workouts: Progress['workouts'] = {}
  const rawWorkouts =
    typeof raw.workouts === 'object' && raw.workouts !== null
      ? (raw.workouts as Record<string, unknown>)
      : {}
  for (const [iso, recordRaw] of Object.entries(rawWorkouts)) {
    if (typeof recordRaw !== 'object' || recordRaw === null) continue
    const record = recordRaw as Record<string, unknown>
    workouts[iso] = {
      reps: typeof record.reps === 'number' ? record.reps : 0,
      kcal: typeof record.kcal === 'number' ? record.kcal : 0,
      completed: record.completed === true,
      completedAt: typeof record.completedAt === 'string' ? record.completedAt : new Date(0).toISOString(),
      counts:
        typeof record.counts === 'object' && record.counts !== null
          ? (record.counts as Record<string, number>)
          : {},
    }
  }
  return {
    version: 1,
    name: typeof raw.name === 'string' ? raw.name : '',
    startDate: raw.startDate,
    coins: raw.coins,
    workouts,
  }
}

/** Last accepted snapshot, surviving reloads of the admin page. */
export function loadCachedSnapshot(): ProgressSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    return raw ? parseProgressSnapshot(raw) : null
  } catch {
    return null
  }
}

export function cacheSnapshot(snapshot: ProgressSnapshot): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot))
  } catch {
    // Storage unavailable/full — the admin page still works for this session.
  }
}

export function clearCachedSnapshot(): void {
  try {
    window.localStorage.removeItem(CACHE_KEY)
  } catch {
    // Nothing to clear.
  }
}
