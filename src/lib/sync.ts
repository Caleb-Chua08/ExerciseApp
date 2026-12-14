/**
 * Automatic progress sync over Supabase, using plain REST — no SDK dependency.
 *
 * Her device: progress.ts queues a debounced upload after every save, so the
 * latest state lands in the `progress_snapshots` table without her doing
 * anything. His device: the /admin page pulls every person's row every 30 s.
 *
 * Each person gets their own row, keyed `<SHARE_CODE>:<name>` — the name is
 * asked once on first use, so two people sharing one share code no longer
 * overwrite each other (the old single-row design showed whichever device
 * had uploaded last, not the person the admin wanted to watch). One person
 * using several devices (iPhone + iPad) is handled too: every device pulls
 * the person's row and merges it into local state, see progress.ts.
 *
 * Access model: the anon key is public (it ships in the client bundle), so
 * the table policies are permissive by design — this is a personal app
 * storing workout counts. The share code scopes the rows the devices use.
 */
import { normalizeProgress } from './snapshot'
import type { Progress } from './progress'
import { SHARE_CODE, SUPABASE_ANON_KEY, SUPABASE_URL } from './syncConfig'

const SYNC_TABLE = 'progress_snapshots'
/** Minimum gap between uploads — recordWorkout fires on every single rep. */
const SYNC_DEBOUNCE_MS = 10_000

export interface RemoteSnapshot {
  /** Person this row belongs to (from the row key / payload). */
  name: string
  exportedAt: string
  progress: Progress
}

/** True when all three values in syncConfig.ts are filled in. */
export function isSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SHARE_CODE)
}

/** Row key scoping a person's progress under the shared code. */
function rowCodeFor(name: string): string {
  const safe = name.trim().replace(/[^A-Za-z0-9_-]+/g, '-') || 'unnamed'
  return `${SHARE_CODE}:${safe}`
}

function restHeaders(extra: Record<string, string> = {}): HeadersInit {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...extra,
  }
}

/** Upserts the person's row with the full progress payload. */
export async function pushProgress(progress: Progress): Promise<void> {
  const row = {
    share_code: rowCodeFor(progress.name),
    payload: progress,
    exported_at: new Date().toISOString(),
  }
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${SYNC_TABLE}`, {
    method: 'POST',
    headers: restHeaders({
      'Content-Type': 'application/json',
      // Merge on the primary key so repeated pushes update the same row.
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify([row]),
  })
  if (!response.ok) {
    throw new Error(`Sync upload failed (${response.status}).`)
  }
}

/**
 * Latest snapshot for every person sharing the code, one entry per row.
 * Rows the admin can't attribute fall back to the name decoded from the key.
 */
export async function fetchRemoteSnapshots(): Promise<RemoteSnapshot[]> {
  const query = new URLSearchParams({
    share_code: `like.${SHARE_CODE}:*`,
    select: 'share_code,payload,exported_at',
    order: 'exported_at.desc',
  })
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${SYNC_TABLE}?${query}`, {
    headers: restHeaders(),
  })
  if (!response.ok) {
    throw new Error(`Sync fetch failed (${response.status}).`)
  }
  const rows = (await response.json()) as Array<{
    share_code: string
    payload: unknown
    exported_at: string
  }>
  const byRow = new Map<string, RemoteSnapshot>()
  for (const row of rows) {
    if (byRow.has(row.share_code)) continue
    try {
      const progress = normalizeProgress(row.payload)
      byRow.set(row.share_code, {
        name: progress.name || row.share_code.slice(SHARE_CODE.length + 1),
        exportedAt:
          typeof row.exported_at === 'string' ? row.exported_at : new Date(0).toISOString(),
        progress,
      })
    } catch {
      // One malformed row (old format, aborted upload) shouldn't hide the
      // other people — skip it.
    }
  }
  return [...byRow.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Latest remote progress for one person (their device-independent row), or
 * null when they have never synced from any device.
 */
export async function fetchRemoteProgress(name: string): Promise<Progress | null> {
  if (!name) return null
  const query = new URLSearchParams({
    share_code: `eq.${rowCodeFor(name)}`,
    select: 'payload,exported_at',
    order: 'exported_at.desc',
    limit: '1',
  })
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${SYNC_TABLE}?${query}`, {
    headers: restHeaders(),
  })
  if (!response.ok) {
    throw new Error(`Sync fetch failed (${response.status}).`)
  }
  const rows = (await response.json()) as Array<{ payload: unknown; exported_at: string }>
  const row = rows[0]
  if (!row) return null
  return normalizeProgress(row.payload)
}

// ---- Debounced upload plumbing used by progress.ts ----

let pending: Progress | null = null
let timer: number | null = null

/** Runs a push right now, bypassing the debounce. */
function pushPending(): void {
  const snapshot = pending
  pending = null
  if (!snapshot) return
  pushProgress(snapshot).catch((err: unknown) => {
    // Fire-and-forget: localStorage already holds the data and the next
    // queued save retries. Logged so sync issues are diagnosable in console.
    console.warn('[sync] upload failed:', err)
  })
}

/**
 * Uploads any pending progress immediately instead of waiting out the
 * debounce — used when a person is first named, so the admin page sees them
 * within seconds even if they close the app right after.
 */
export function flushRemoteSync(): void {
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = null
  }
  pushPending()
}

/**
 * Schedules an upload at most once per SYNC_DEBOUNCE_MS. recordWorkout fires
 * on every rep, and hammering the REST endpoint per rep would burn the free
 * quota for no benefit — the latest state always wins.
 */
export function queueRemoteSync(progress: Progress): void {
  if (!isSyncConfigured()) return
  pending = progress
  if (timer !== null) return
  timer = window.setTimeout(() => {
    timer = null
    pushPending()
  }, SYNC_DEBOUNCE_MS)
}
