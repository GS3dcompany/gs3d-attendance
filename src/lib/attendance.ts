// Attendance domain helpers (shared by API + client)

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'LEAVE'

// Company policy config
export const WORK_START = 9 // 9:00 AM
export const LATE_THRESHOLD_MINUTES = 30 // late after 9:30 AM
export const HALF_DAY_HOURS = 5 // less than 5 worked hours = half day

export function todayKey(date: Date = new Date()): string {
  return toDateKey(date)
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function calcWorkHours(checkIn: string | null, checkOut: string | null): number | null {
  if (!checkIn || !checkOut) return null
  const diff = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  const hours = diff / (1000 * 60 * 60)
  return Math.round(hours * 100) / 100
}

export function calcStatus(checkIn: string | null, checkOut: string | null): AttendanceStatus {
  if (!checkIn) return 'ABSENT'
  const d = new Date(checkIn)
  const lateLimit = new Date(d)
  lateLimit.setHours(WORK_START, LATE_THRESHOLD_MINUTES, 0, 0)
  const isLate = d.getTime() > lateLimit.getTime()
  const hours = calcWorkHours(checkIn, checkOut)
  if (hours !== null && hours < HALF_DAY_HOURS) return 'HALF_DAY'
  if (isLate) return 'LATE'
  return 'PRESENT'
}

export const STATUS_META: Record<AttendanceStatus, { label: string; color: string; dot: string; badge: string }> = {
  PRESENT: { label: 'Present', color: 'text-emerald-700', dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  LATE: { label: 'Late', color: 'text-amber-700', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700 border-amber-200' },
  HALF_DAY: { label: 'Half Day', color: 'text-violet-700', dot: 'bg-violet-500', badge: 'bg-violet-100 text-violet-700 border-violet-200' },
  ABSENT: { label: 'Absent', color: 'text-rose-700', dot: 'bg-rose-500', badge: 'bg-rose-100 text-rose-700 border-rose-200' },
  LEAVE: { label: 'On Leave', color: 'text-sky-700', dot: 'bg-sky-500', badge: 'bg-sky-100 text-sky-700 border-sky-200' },
}

export function isWeekend(d: Date): boolean {
  const day = d.getDay()
  return day === 0 || day === 6
}

export function monthMatrix(year: number, month: number): (Date | null)[][] {
  // month is 0-based
  const first = new Date(year, month, 1)
  const startDay = first.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = []
  for (let i = 0; i < startDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d))
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (Date | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function formatHours(h: number | null | undefined): string {
  if (h === null || h === undefined) return '—'
  const hrs = Math.floor(h)
  const mins = Math.round((h - hrs) * 60)
  if (mins === 0) return `${hrs}h`
  return `${hrs}h ${mins}m`
}
