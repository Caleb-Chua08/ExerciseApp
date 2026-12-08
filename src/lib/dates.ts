/** Date helpers that work in local time to avoid timezone off-by-one errors. */

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function diffInDays(aISO: string, bISO: string): number {
  const a = parseISODate(aISO).getTime()
  const b = parseISODate(bISO).getTime()
  return Math.round((a - b) / 86_400_000)
}
