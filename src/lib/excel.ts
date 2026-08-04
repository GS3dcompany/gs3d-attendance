import * as XLSX from 'xlsx'
import { db } from './db'
import { calcStatus, calcWorkHours } from './attendance'

export const IMPORT_HEADERS = [
  'Employee ID',
  'Name',
  'Date (YYYY-MM-DD)',
  'Check In (HH:MM)',
  'Check Out (HH:MM)',
  'Status',
  'Notes',
]

export interface ImportRow {
  employeeId: string
  name: string
  date: string
  checkIn: string | null
  checkOut: string | null
  status: string
  notes: string | null
}

export interface ImportResult {
  imported: number
  skipped: number
  errors: string[]
}

// Parse an uploaded xlsx/csv File into ImportRow[]
export async function parseAttendanceFile(file: File): Promise<ImportRow[]> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) throw new Error('No sheet found in workbook')
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })
  const out: ImportRow[] = []
  for (const r of rows) {
    const get = (keys: string[]) => {
      for (const k of keys) {
        for (const real of Object.keys(r)) {
          if (real.toLowerCase().trim() === k.toLowerCase().trim()) return String(r[real] ?? '').trim()
        }
      }
      return ''
    }
    const employeeId = get(['Employee ID', 'employeeId', 'employee_id', 'id'])
    const name = get(['Name', 'name'])
    const date = get(['Date (YYYY-MM-DD)', 'Date', 'date'])
    const checkIn = get(['Check In (HH:MM)', 'Check In', 'checkIn', 'check_in'])
    const checkOut = get(['Check Out (HH:MM)', 'Check Out', 'checkOut', 'check_out'])
    const status = get(['Status', 'status'])
    const notes = get(['Notes', 'notes'])
    if (!employeeId && !date) continue
    out.push({ employeeId, name, date, checkIn: checkIn || null, checkOut: checkOut || null, status: status || '', notes: notes || null })
  }
  return out
}

function combineDateTime(dateKey: string, time: string | null): string | null {
  if (!time) return null
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return null
  // time may be "HH:MM" or an Excel time fraction
  let hh = 0, mm = 0
  if (typeof time === 'string' && time.includes(':')) {
    const parts = time.split(':')
    hh = parseInt(parts[0], 10) || 0
    mm = parseInt(parts[1], 10) || 0
  } else if (!isNaN(Number(time))) {
    const frac = Number(time)
    if (frac > 0 && frac < 1) {
      // Excel time fraction of a day
      const totalMin = Math.round(frac * 24 * 60)
      hh = Math.floor(totalMin / 60)
      mm = totalMin % 60
    }
  }
  const dt = new Date(y, m - 1, d, hh, mm, 0)
  return dt.toISOString()
}

export async function importRows(rows: ImportRow[]): Promise<ImportResult> {
  let imported = 0
  let skipped = 0
  const errors: string[] = []

  for (const row of rows) {
    if (!row.employeeId) { skipped++; errors.push(`Row skipped: missing Employee ID`); continue }
    if (!row.date) { skipped++; errors.push(`Row skipped: missing date for ${row.employeeId}`); continue }
    const normalizedDate = normalizeDate(row.date)
    if (!normalizedDate) { skipped++; errors.push(`Row skipped: invalid date "${row.date}" for ${row.employeeId}`); continue }

    const user = await db.user.findUnique({ where: { employeeId: row.employeeId } })
    if (!user) { skipped++; errors.push(`Row skipped: unknown Employee ID "${row.employeeId}"`); continue }

    const checkIn = combineDateTime(normalizedDate, row.checkIn)
    const checkOut = combineDateTime(normalizedDate, row.checkOut)

    let status = row.status.toUpperCase().trim()
    if (!['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE'].includes(status)) {
      status = calcStatus(checkIn, checkOut)
    }
    const workHours = calcWorkHours(checkIn, checkOut)

    await db.attendance.upsert({
      where: { userId_date: { userId: user.id, date: normalizedDate } },
      create: {
        userId: user.id,
        date: normalizedDate,
        checkIn,
        checkOut,
        status,
        workHours,
        notes: row.notes,
        source: 'IMPORT',
      },
      update: {
        checkIn,
        checkOut,
        status,
        workHours,
        notes: row.notes,
        source: 'IMPORT',
      },
    })
    imported++
  }

  return { imported, skipped, errors }
}

function normalizeDate(input: string): string | null {
  // Accept YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, or Excel date serial
  const s = input.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  // Excel serial date number
  if (/^\d+$/.test(s)) {
    const serial = Number(s)
    if (serial > 30000 && serial < 80000) {
      // Excel epoch 1899-12-30
      const ms = (serial - 25569) * 86400 * 1000
      const d = new Date(ms)
      const y = d.getUTCFullYear()
      const m = String(d.getUTCMonth() + 1).padStart(2, '0')
      const day = String(d.getUTCDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }
  }
  // DD/MM/YYYY or MM/DD/YYYY -> assume DD/MM/YYYY (Indian locale)
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) {
    const dd = m[1].padStart(2, '0')
    const mm = m[2].padStart(2, '0')
    return `${m[3]}-${mm}-${dd}`
  }
  const d = new Date(s)
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${mm}-${day}`
  }
  return null
}

export function buildExportWorkbook(records: Array<{
  date: string
  checkIn: string | null
  checkOut: string | null
  status: string
  workHours: number | null
  notes: string | null
  source: string
  user: { name: string; employeeId: string | null; department: string | null }
}>) {
  const data = records.map((r, i) => ({
    '#': i + 1,
    'Employee ID': r.user.employeeId ?? '',
    'Name': r.user.name,
    'Department': r.user.department ?? '',
    'Date': r.date,
    'Check In': r.checkIn ? new Date(r.checkIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    'Check Out': r.checkOut ? new Date(r.checkOut).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    'Work Hours': r.workHours ?? '',
    'Status': r.status,
    'Source': r.source,
    'Notes': r.notes ?? '',
  }))
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance')
  return wb
}

export function buildTemplateWorkbook(employees: Array<{ name: string; employeeId: string | null; department: string | null }>) {
  const today = new Date()
  const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const sample = employees.slice(0, 5).map((e, i) => ({
    'Employee ID': e.employeeId ?? `GS-00${i + 1}`,
    'Name': e.name,
    'Date (YYYY-MM-DD)': dateStr,
    'Check In (HH:MM)': '09:05',
    'Check Out (HH:MM)': '18:10',
    'Status': 'PRESENT',
    'Notes': '',
  }))
  const ws = XLSX.utils.json_to_sheet(sample.length ? sample : [{ 'Employee ID': '', 'Name': '', 'Date (YYYY-MM-DD)': '', 'Check In (HH:MM)': '', 'Check Out (HH:MM)': '', 'Status': '', 'Notes': '' }])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Template')
  return wb
}

export function workbookToBuffer(wb: XLSX.WorkBook): ArrayBuffer {
  const arr = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return arr
}
