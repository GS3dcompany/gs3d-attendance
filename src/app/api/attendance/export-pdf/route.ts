import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { buildAttendancePdf, type PdfRecord } from '@/lib/pdf'

// GET /api/attendance/export-pdf?month=YYYY-MM
export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month')
  const where: { date?: { startsWith: string }; deletedAt: null } = { deletedAt: null }
  if (month) where.date = { startsWith: month }
  const records = await db.attendance.findMany({
    where,
    orderBy: [{ date: 'desc' }, { user: { name: 'asc' } }],
    include: { user: { include: { department: true, designation: true } } },
    take: 500,
  })
  const pdfRecords: PdfRecord[] = records.map((r) => ({
    employeeId: r.user.employeeId,
    name: r.user.name,
    department: r.user.department?.name ?? null,
    designation: r.user.designation?.name ?? null,
    date: r.date,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    workHours: r.workHours,
    overtime: r.overtimeHours,
    lateMinutes: r.lateMinutes,
    earlyExitMinutes: r.earlyExitMinutes,
    status: r.status,
    location: r.inLat != null ? `${r.inLat.toFixed(4)}, ${r.inLng?.toFixed(4)}` : null,
    source: r.source,
  }))
  const bytes = await buildAttendancePdf({
    title: 'Attendance Report',
    subtitle: month ? `Month: ${month}` : 'All records',
    records: pdfRecords,
  })
  const filename = month ? `attendance-${month}.pdf` : 'attendance-all.pdf'
  return new NextResponse(bytes as unknown as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
})
