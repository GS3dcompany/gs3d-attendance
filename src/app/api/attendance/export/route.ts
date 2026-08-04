import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { buildExportWorkbook, workbookToBuffer } from '@/lib/excel'

// GET /api/attendance/export?month=YYYY-MM
export const GET = apiHandler(async (req) => {
  await requireAdmin()
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month') // optional YYYY-MM

  const where = month ? { date: { startsWith: month } } : {}
  const records = await db.attendance.findMany({
    where,
    orderBy: [{ date: 'desc' }, { user: { name: 'asc' } }],
    include: { user: { select: { name: true, employeeId: true, department: true } } },
  })

  const wb = buildExportWorkbook(records)
  const buf = workbookToBuffer(wb)
  const filename = month ? `attendance-${month}.xlsx` : `attendance-all.xlsx`
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
})
