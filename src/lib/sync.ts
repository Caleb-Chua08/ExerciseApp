/**
 * Automatic progress sync over Supabase, using plain REST — no SDK dependency.
 *
 * Her device: progress.ts queues a debounced upload after every save, so the
 * latest state lands in the `progress_snapshots` table without her doing
 * anything. His device: the /admin page pulls the latest row every 30 s.
 *
 * Access model: the anon key is public (it ships in the client bundle), so
 * the table policies are permissive by design — this is a personal app
 * storing workout counts. The share code scopes the row both devices use.
 */
import { normalizeProgress } from './snapshot'
import type { Progress } from './progress'
import { SHARE_CODE, SUPABASE_ANON_KEY, SUPABASE_URL } from './syncConfig'

const SYNC_TABLE = 'progress_snapshots'
/** Minimum gap between uploads — recordWorkout fires on every single rep. */
const SYNC_DEBOUNCE_MS = 10_000

export interface RemoteSnapshot {
  exportedAt: string
  progress: Progress
}

/** True when all three values in syncConfig.ts are filled in. */
export function isSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SHARE_CODE)
}

function restHeaders(extra: Record<string, string> = {}): HeadersInit {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...extra,
  }
}

/** Upserts the share-code row with the full progress payload. */
export async function pushProgress(progress: Progress): Promise<void> {
  const row = {
    share_code: SHARE_CODE,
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

/** Latest snapshot for the share code, or null when nothing has synced yet. */
export async function fetchRemoteSnapshot(): Promise<RemoteSnapshot | null> {
  const query = new URLSearchParams({
    share_code: `eq.${SHARE_CODE}`,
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
  return {
    exportedAt: typeof row.exported_at === 'string' ? row.exported_at : new Date(0).toISOString(),
    progress: normalizeProgress(row.payload),
  }
}

// ---- Debounced upload plumbing used by progress.ts ----

let pending: Progress | null = null
let timer: number | null = null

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
    const snapshot = pending
    pending = null
    if (!snapshot) return
    pushProgress(snapshot).catch((err: unknown) => {
      // Fire-and-forget: localStorage already holds the data and the next
      // queued save retries. Logged so sync issues are diagnosable in console.
      console.warn('[sync] upload failed:', err)
    })
  }, SYNC_DEBOUNCE_MS)
}
