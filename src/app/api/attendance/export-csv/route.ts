import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { buildCSV } from '@/lib/excel'

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month')
  const where: { date?: { startsWith: string }; deletedAt: null } = { deletedAt: null }
  if (month) where.date = { startsWith: month }
  const records = await db.attendance.findMany({
    where,
    orderBy: [{ date: 'desc' }, { user: { name: 'asc' } }],
    include: { user: { include: { department: true } } },
  })
  const rows = records.map((r, i) => ({
    '#': i + 1,
    'Employee ID': r.user.employeeId ?? '',
    'Name': r.user.name,
    'Department': r.user.department?.name ?? '',
    'Date': r.date,
    'Check In': r.checkIn ? new Date(r.checkIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    'Check Out': r.checkOut ? new Date(r.checkOut).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    'Work Hours': r.workHours ?? '',
    'Overtime': r.overtimeHours ?? '',
    'Late (min)': r.lateMinutes ?? '',
    'Status': r.status,
    'Location': r.inLat != null ? `${r.inLat.toFixed(4)}, ${r.inLng?.toFixed(4)}` : '',
  }))
  const csv = buildCSV(rows)
  const filename = month ? `attendance-${month}.csv` : 'attendance-all.csv'
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
})
