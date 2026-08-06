// Attendance domain helpers (shared by API + client)

export type AttendanceStatus =
  | 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY'
  | 'HOLIDAY' | 'WEEKEND' | 'WFH' | 'REMOTE' | 'ONDUTY'
  | 'LEAVE' | 'PAID_LEAVE' | 'SICK_LEAVE' | 'CASUAL_LEAVE' | 'OVERTIME'

export interface CalcInput {
  officeStart: string // "HH:MM"
  officeEnd: string
  lateThresholdMin: number
  halfDayHours: number
  fullDayHours: number
  overtimeAfterHours: number
}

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
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
}

export function formatDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

function toMin(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function calcWorkHours(checkIn: string | null, checkOut: string | null): number | null {
  if (!checkIn || !checkOut) return null
  const diff = new Date(checkOut).getTime() - new Date(checkIn).getTime()
  if (diff < 0) return null
  return Math.round((diff / (1000 * 60 * 60)) * 100) / 100
}

export function calcLateMinutes(checkIn: string | null, cfg: CalcInput): number {
  if (!checkIn || !cfg.officeStart) return 0
  const d = new Date(checkIn)
  const start = new Date(d)
  const parts = cfg.officeStart.split(':')
  const sh = Number(parts[0]) || 0
  const sm = Number(parts[1]) || 0
  start.setHours(sh, sm + (cfg.lateThresholdMin || 0), 0, 0)
  const diff = (d.getTime() - start.getTime()) / 60000
  return diff > 0 ? Math.round(diff) : 0
}

export function calcEarlyExitMinutes(checkOut: string | null, cfg: CalcInput): number {
  if (!checkOut || !cfg.officeEnd) return 0
  const d = new Date(checkOut)
  const end = new Date(d)
  const parts = cfg.officeEnd.split(':')
  const eh = Number(parts[0]) || 0
  const em = Number(parts[1]) || 0
  end.setHours(eh, em, 0, 0)
  const diff = (end.getTime() - d.getTime()) / 60000
  return diff > 0 ? Math.round(diff) : 0
}

export function calcOvertimeHours(checkIn: string | null, checkOut: string | null, workHours: number | null, cfg: CalcInput): number {
  if (!workHours) return 0
  return workHours > cfg.overtimeAfterHours ? Math.round((workHours - cfg.overtimeAfterHours) * 100) / 100 : 0
}

export function calcStatus(
  checkIn: string | null,
  checkOut: string | null,
  cfg: CalcInput
): AttendanceStatus {
  if (!checkIn) return 'ABSENT'
  const late = calcLateMinutes(checkIn, cfg)
  const hours = calcWorkHours(checkIn, checkOut)
  const halfDay = cfg.halfDayHours || 5
  const overtimeAfter = cfg.overtimeAfterHours || 9
  if (hours !== null && hours < halfDay) return 'HALF_DAY'
  if (late > 0) return 'LATE'
  if (hours !== null && hours > overtimeAfter) return 'OVERTIME'
  return 'PRESENT'
}

export const STATUS_META: { [k in AttendanceStatus]: { label: string; color: string; dot: string; badge: string; hex: string } } = {
  PRESENT:     { label: 'Present',     color: 'text-emerald-700', dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200', hex: '#10b981' },
  LATE:        { label: 'Late',        color: 'text-amber-700',   dot: 'bg-amber-500',   badge: 'bg-amber-100 text-amber-700 border-amber-200',       hex: '#f59e0b' },
  HALF_DAY:    { label: 'Half Day',    color: 'text-violet-700',  dot: 'bg-violet-500',  badge: 'bg-violet-100 text-violet-700 border-violet-200',    hex: '#8b5cf6' },
  OVERTIME:    { label: 'Overtime',    color: 'text-teal-700',    dot: 'bg-teal-500',    badge: 'bg-teal-100 text-teal-700 border-teal-200',          hex: '#14b8a6' },
  ABSENT:      { label: 'Absent',      color: 'text-rose-700',    dot: 'bg-rose-500',    badge: 'bg-rose-100 text-rose-700 border-rose-200',          hex: '#f43f5e' },
  LEAVE:       { label: 'On Leave',    color: 'text-sky-700',     dot: 'bg-sky-500',     badge: 'bg-sky-100 text-sky-700 border-sky-200',             hex: '#0ea5e9' },
  PAID_LEAVE:  { label: 'Paid Leave',  color: 'text-sky-700',     dot: 'bg-sky-500',     badge: 'bg-sky-100 text-sky-700 border-sky-200',             hex: '#0ea5e9' },
  SICK_LEAVE:  { label: 'Sick Leave',  color: 'text-indigo-700',  dot: 'bg-indigo-500',  badge: 'bg-indigo-100 text-indigo-700 border-indigo-200',    hex: '#6366f1' },
  CASUAL_LEAVE:{ label: 'Casual Leave',color: 'text-cyan-700',    dot: 'bg-cyan-500',    badge: 'bg-cyan-100 text-cyan-700 border-cyan-200',          hex: '#06b6d4' },
  HOLIDAY:     { label: 'Holiday',     color: 'text-slate-600',   dot: 'bg-slate-400',   badge: 'bg-slate-100 text-slate-600 border-slate-200',       hex: '#94a3b8' },
  WEEKEND:     { label: 'Weekend',     color: 'text-slate-500',   dot: 'bg-slate-300',   badge: 'bg-slate-50 text-slate-500 border-slate-200',        hex: '#cbd5e1' },
  WFH:         { label: 'Work From Home', color: 'text-fuchsia-700', dot: 'bg-fuchsia-500', badge: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200', hex: '#d946ef' },
  REMOTE:      { label: 'Remote',      color: 'text-purple-700',  dot: 'bg-purple-500',  badge: 'bg-purple-100 text-purple-700 border-purple-200',     hex: '#a855f7' },
  ONDUTY:      { label: 'On Duty',     color: 'text-blue-700',    dot: 'bg-blue-500',    badge: 'bg-blue-100 text-blue-700 border-blue-200',          hex: '#3b82f6' },
}

export const ALL_STATUSES: AttendanceStatus[] = [
  'PRESENT', 'LATE', 'HALF_DAY', 'OVERTIME', 'ABSENT',
  'LEAVE', 'PAID_LEAVE', 'SICK_LEAVE', 'CASUAL_LEAVE',
  'HOLIDAY', 'WEEKEND', 'WFH', 'REMOTE', 'ONDUTY',
]

export function isWeekend(d: Date, workWeek: Set<number>): boolean {
  return !workWeek.has(d.getDay())
}

export function monthMatrix(year: number, month: number): (Date | null)[][] {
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

export function formatMinutes(m: number | null | undefined): string {
  if (!m) return '—'
  const h = Math.floor(m / 60)
  const min = m % 60
  if (h === 0) return `${min}m`
  return `${h}h ${min}m`
}

export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}
