import * as XLSX from 'xlsx'
import { db } from './db'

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

function combineDateTime(dateKey: string, time: string | null): string | null {
  if (!time) return null
  const [y, m, d] = dateKey.split('-').map(Number)
  if (!y || !m || !d) return null
  let hh = 0, mm = 0
  if (typeof time === 'string' && time.includes(':')) {
    const parts = time.split(':')
    hh = parseInt(parts[0], 10) || 0
    mm = parseInt(parts[1], 10) || 0
  } else if (!isNaN(Number(time))) {
    const frac = Number(time)
    if (frac > 0 && frac < 1) {
      const totalMin = Math.round(frac * 24 * 60)
      hh = Math.floor(totalMin / 60)
      mm = totalMin % 60
    }
  }
  return new Date(y, m - 1, d, hh, mm, 0).toISOString()
}

function normalizeDate(input: string): string | null {
  const s = input.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  if (/^\d+$/.test(s)) {
    const serial = Number(s)
    if (serial > 30000 && serial < 80000) {
      const ms = (serial - 25569) * 86400 * 1000
      const d = new Date(ms)
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
    }
  }
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  const d = new Date(s)
  if (!isNaN(d.getTime())) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  return null
}

export async function parseAttendanceFile(file: File): Promise<ImportRow[]> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) throw new Error('No sheet found in workbook')
  const rows = XLSX.utils.sheet_to_json<{ [k: string]: unknown }>(ws, { defval: '' })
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
    const employeeId = get(['Employee ID', 'employeeId', 'employee_id'])
    const name = get(['Name', 'name'])
    const date = get(['Date (YYYY-MM-DD)', 'Date', 'date'])
    const checkIn = get(['Check In (HH:MM)', 'Check In', 'checkIn'])
    const checkOut = get(['Check Out (HH:MM)', 'Check Out', 'checkOut'])
    const status = get(['Status', 'status'])
    const notes = get(['Notes', 'notes'])
    if (!employeeId && !date) continue
    out.push({ employeeId, name, date, checkIn: checkIn || null, checkOut: checkOut || null, status: status || '', notes: notes || null })
  }
  return out
}

export async function importRows(rows: ImportRow[]): Promise<ImportResult> {
  let imported = 0
  let skipped = 0
  const errors: string[] = []
  const { getConfig } = await import('./config')
  const { calcStatus, calcWorkHours, calcLateMinutes, calcEarlyExitMinutes, calcOvertimeHours } = await import('./attendance')
  const cfg = await getConfig()
  const calcInput = {
    officeStart: cfg.officeStart, officeEnd: cfg.officeEnd,
    lateThresholdMin: cfg.lateThresholdMin, halfDayHours: cfg.halfDayHours,
    fullDayHours: cfg.fullDayHours, overtimeAfterHours: cfg.overtimeAfterHours,
  }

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
    const valid = ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE', 'PAID_LEAVE', 'SICK_LEAVE', 'CASUAL_LEAVE', 'WFH', 'REMOTE', 'ONDUTY', 'OVERTIME']
    if (!valid.includes(status)) status = calcStatus(checkIn, checkOut, calcInput)
    const workHours = calcWorkHours(checkIn, checkOut)
    const lateMinutes = calcLateMinutes(checkIn, calcInput)
    const earlyExitMinutes = calcEarlyExitMinutes(checkOut, calcInput)
    const overtimeHours = calcOvertimeHours(checkIn, checkOut, workHours, calcInput)

    await db.attendance.upsert({
      where: { userId_date: { userId: user.id, date: normalizedDate } },
      create: { userId: user.id, date: normalizedDate, checkIn, checkOut, status, workHours, overtimeHours, lateMinutes, earlyExitMinutes, notes: row.notes, source: 'IMPORT' },
      update: { checkIn, checkOut, status, workHours, overtimeHours, lateMinutes, earlyExitMinutes, notes: row.notes, source: 'IMPORT' },
    })
    imported++
  }
  return { imported, skipped, errors }
}

export function buildExportWorkbook(records: Array<{
  date: string; checkIn: string | null; checkOut: string | null; status: string;
  workHours: number | null; overtimeHours: number | null; lateMinutes: number | null;
  earlyExitMinutes: number | null; inLat: number | null; inLng: number | null;
  source: string | null; notes: string | null;
  faceVerifiedIn?: boolean | null; faceScoreIn?: number | null;
  user: { name: string; employeeId: string | null; department?: string | null; designation?: string | null }
}>) {
  const data = records.map((r, i) => ({
    '#': i + 1,
    'Employee ID': r.user.employeeId ?? '',
    'Name': r.user.name,
    'Department': r.user.department ?? '',
    'Designation': r.user.designation ?? '',
    'Date': r.date,
    'Check In': r.checkIn ? new Date(r.checkIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    'Check Out': r.checkOut ? new Date(r.checkOut).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    'Work Hours': r.workHours ?? '',
    'Overtime': r.overtimeHours ?? '',
    'Late (min)': r.lateMinutes ?? '',
    'Early Exit (min)': r.earlyExitMinutes ?? '',
    'Status': r.status,
    'Location': r.inLat != null ? `${r.inLat.toFixed(4)}, ${r.inLng?.toFixed(4)}` : '',
    'Source': r.source ?? '',
    'Face Verified': r.faceVerifiedIn ? `Yes (${r.faceScoreIn ?? 0}%)` : 'No',
    'Notes': r.notes ?? '',
  }))
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance')
  return wb
}

export function buildTemplateWorkbook(employees: Array<{ name: string; employeeId: string | null; department?: string | null }>) {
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
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}

// CSV helper
export function buildCSV(records: Array<{ [k: string]: unknown }>): string {
  if (records.length === 0) return ''
  const headers = Object.keys(records[0])
  const escape = (v: unknown) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.join(','), ...records.map((r) => headers.map((h) => escape(r[h])).join(','))]
  return lines.join('\n')
}

// ─── Bulk employee import ───────────────────────────────────────
export interface EmployeeImportRow {
  name: string
  email: string
  employeeId: string
  phone?: string
  department?: string
  designation?: string
  shift?: string
  joiningDate?: string
}

export async function parseEmployeeFile(file: File): Promise<EmployeeImportRow[]> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) throw new Error('No sheet found')
  const rows = XLSX.utils.sheet_to_json<{ [k: string]: unknown }>(ws, { defval: '' })
  const out: EmployeeImportRow[] = []
  for (const r of rows) {
    const get = (keys: string[]) => {
      for (const k of keys) {
        for (const real of Object.keys(r)) {
          if (real.toLowerCase().trim() === k.toLowerCase().trim()) return String(r[real] ?? '').trim()
        }
      }
      return ''
    }
    const name = get(['Name', 'name'])
    const email = get(['Email', 'email'])
    const employeeId = get(['Employee ID', 'employeeId'])
    if (!name || !email || !employeeId) continue
    out.push({
      name, email, employeeId,
      phone: get(['Phone', 'phone']),
      department: get(['Department', 'department']),
      designation: get(['Designation', 'designation']),
      shift: get(['Shift', 'shift']),
      joiningDate: get(['Joining Date', 'joiningDate', 'JoiningDate']),
    })
  }
  return out
}

export async function importEmployees(rows: EmployeeImportRow[], defaultPassword: string): Promise<{ imported: number; skipped: number; errors: string[] }> {
  const { hashPassword } = await import('./auth')
  let imported = 0, skipped = 0
  const errors: string[] = []
  for (const row of rows) {
    const existing = await db.user.findFirst({
      where: { OR: [{ email: row.email.toLowerCase() }, ...(row.employeeId ? [{ employeeId: row.employeeId }] : [])] },
    })
    if (existing) { skipped++; errors.push(`Skipped ${row.name}: email/ID already exists`); continue }
    let departmentId: string | null = null
    if (row.department) {
      const d = await db.department.upsert({ where: { name: row.department }, update: {}, create: { name: row.department } })
      departmentId = d.id
    }
    let designationId: string | null = null
    if (row.designation) {
      const dg = await db.designation.upsert({ where: { name: row.designation }, update: {}, create: { name: row.designation } })
      designationId = dg.id
    }
    let shiftId: string | null = null
    if (row.shift) {
      const sh = await db.shift.findUnique({ where: { name: row.shift } })
      shiftId = sh?.id ?? null
    }
    await db.user.create({
      data: {
        name: row.name, email: row.email.toLowerCase(), password: await hashPassword(defaultPassword),
        role: 'EMPLOYEE', employeeId: row.employeeId, phone: row.phone || null,
        departmentId, designationId, shiftId, joiningDate: row.joiningDate || null,
      },
    })
    imported++
  }
  return { imported, skipped, errors }
}

export function buildEmployeeTemplateWorkbook() {
  const sample = [{
    'Name': 'John Doe',
    'Email': 'john@gs3dprinting.com',
    'Employee ID': 'GS-010',
    'Phone': '+91 90000 00010',
    'Department': 'Production',
    'Designation': 'Engineer',
    'Shift': 'General',
    'Joining Date': '2024-01-15',
  }]
  const ws = XLSX.utils.json_to_sheet(sample)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Employees')
  return wb
}
