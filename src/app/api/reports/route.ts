import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { getConfig, workWeekDays } from '@/lib/config'
import { toDateKey, parseDateKey } from '@/lib/attendance'

// GET /api/reports?month=YYYY-MM  → aggregated analytics for the month
export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month') || (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })()

  const records = await db.attendance.findMany({
    where: { date: { startsWith: month }, deletedAt: null },
    include: { user: { select: { id: true, name: true, employeeId: true, department: { select: { name: true } }, designation: { select: { name: true } } } } },
  })
  const employees = await db.user.findMany({ where: { role: 'EMPLOYEE', deletedAt: null, active: true }, select: { id: true, name: true, employeeId: true, department: { select: { name: true } } } })

  const cfg = await getConfig()
  const ww = workWeekDays(cfg)

  // Daily series
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const daily: { date: string; present: number; late: number; absent: number; half: number; leave: number }[] = []
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${month}-${String(d).padStart(2, '0')}`
    const dayRecords = records.filter((r) => r.date === key && r.checkIn)
    daily.push({
      date: key,
      present: dayRecords.filter((r) => r.status === 'PRESENT' || r.status === 'OVERTIME').length,
      late: dayRecords.filter((r) => r.status === 'LATE').length,
      absent: dayRecords.filter((r) => r.status === 'ABSENT').length,
      half: dayRecords.filter((r) => r.status === 'HALF_DAY').length,
      leave: dayRecords.filter((r) => r.status.includes('LEAVE')).length,
    })
  }

  // Department breakdown
  const deptMap = new Map<string, { present: number; late: number; absent: number; total: number }>()
  for (const e of employees) {
    const dept = e.department?.name || 'Unassigned'
    if (!deptMap.has(dept)) deptMap.set(dept, { present: 0, late: 0, absent: 0, total: 0 })
  }
  for (const r of records) {
    const dept = r.user.department?.name || 'Unassigned'
    const entry = deptMap.get(dept) || { present: 0, late: 0, absent: 0, total: 0 }
    entry.total++
    if (r.status === 'PRESENT' || r.status === 'OVERTIME') entry.present++
    else if (r.status === 'LATE') entry.late++
    else if (r.status === 'ABSENT') entry.absent++
    deptMap.set(dept, entry)
  }

  // Totals
  const total = records.length || 1
  const totals = {
    present: records.filter((r) => r.status === 'PRESENT' || r.status === 'OVERTIME').length,
    late: records.filter((r) => r.status === 'LATE').length,
    half: records.filter((r) => r.status === 'HALF_DAY').length,
    absent: records.filter((r) => r.status === 'ABSENT').length,
    leave: records.filter((r) => r.status.includes('LEAVE')).length,
    overtime: records.filter((r) => r.overtimeHours && r.overtimeHours > 0).length,
    totalOvertimeHours: records.reduce((s, r) => s + (r.overtimeHours || 0), 0),
    avgWorkHours: records.length ? Math.round((records.reduce((s, r) => s + (r.workHours || 0), 0) / records.length) * 100) / 100 : 0,
  }

  // Employee performance summary
  const empPerf = employees.map((e) => {
    const er = records.filter((r) => r.userId === e.id)
    const present = er.filter((r) => r.status === 'PRESENT' || r.status === 'OVERTIME').length
    const late = er.filter((r) => r.status === 'LATE').length
    const absent = er.filter((r) => r.status === 'ABSENT').length
    const overtime = er.reduce((s, r) => s + (r.overtimeHours || 0), 0)
    const worked = er.reduce((s, r) => s + (r.workHours || 0), 0)
    return {
      id: e.id, name: e.name, employeeId: e.employeeId,
      department: e.department?.name || null,
      present, late, absent, overtimeHours: Math.round(overtime * 100) / 100,
      workedHours: Math.round(worked * 100) / 100,
      attendanceRate: er.length ? Math.round(((present + late) / er.length) * 100) : 0,
      records: er.length,
    }
  }).sort((a, b) => b.attendanceRate - a.attendanceRate)

  return NextResponse.json({
    month,
    daily,
    departments: Array.from(deptMap.entries()).map(([name, v]) => ({ name, ...v })),
    totals,
    employees: empPerf,
    rate: {
      attendance: Math.round(((totals.present + totals.late) / total) * 100),
      late: Math.round((totals.late / total) * 100),
      absentee: Math.round((totals.absent / total) * 100),
    },
  })
})
