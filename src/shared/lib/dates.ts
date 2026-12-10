const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function diffDays(fromIso: string, toIso: string): number {
  return Math.round((parseISODate(toIso).getTime() - parseISODate(fromIso).getTime()) / 86_400_000)
}

const shortFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const longFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export const formatShortDate = (iso: string) => shortFmt.format(parseISODate(iso))
export const formatLongDate = (iso: string) => longFmt.format(parseISODate(iso))
export const formatDateTime = (isoDateTime: string) => timeFmt.format(new Date(isoDateTime))

export function formatRelative(isoDateTime: string, now: number): string {
  const seconds = Math.round((now - new Date(isoDateTime).getTime()) / 1000)
  if (seconds < 45) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatDateTime(isoDateTime)
}

export type DueState = 'none' | 'overdue' | 'soon' | 'later'

export const DUE_SOON_DAYS = 3

export function dueState(dueDate: string | null, today: string, done: boolean): DueState {
  if (!dueDate || done) return 'none'
  const days = diffDays(today, dueDate)
  if (days < 0) return 'overdue'
  if (days <= DUE_SOON_DAYS) return 'soon'
  return 'later'
}
