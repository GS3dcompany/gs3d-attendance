import { db } from './db'
import type { AttendanceConfig } from '@prisma/client'

let cache: AttendanceConfig | null = null
let cachedAt = 0
const TTL = 30_000 // 30s

export async function getConfig(): Promise<AttendanceConfig> {
  if (cache && Date.now() - cachedAt < TTL) return cache
  let cfg = await db.attendanceConfig.findUnique({ where: { id: 'default' } })
  if (!cfg) cfg = await db.attendanceConfig.create({ data: { id: 'default' } })
  cache = cfg
  cachedAt = Date.now()
  return cfg
}

export function invalidateConfig() {
  cache = null
}

// Parse "HH:MM" -> minutes from midnight
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function minutesToTime(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// workWeek "1,2,3,4,5" → set of JS getDay() (0=Sun..6=Sat)
export function workWeekDays(cfg: AttendanceConfig): Set<number> {
  const map: { [k: string]: number } = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 0 }
  return new Set(cfg.workWeek.split(',').map((s) => map[s.trim()]).filter((n) => n !== undefined))
}

export function isWorkingDay(cfg: AttendanceConfig, d: Date): boolean {
  return workWeekDays(cfg).has(d.getDay())
}
