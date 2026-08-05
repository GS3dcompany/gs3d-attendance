import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { buildTemplateWorkbook, workbookToBuffer } from '@/lib/excel'

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const users = await db.user.findMany({
    where: { role: 'EMPLOYEE' },
    orderBy: { name: 'asc' },
    select: { name: true, employeeId: true, department: { select: { name: true } } },
  })
  // Map to the shape expected by buildTemplateWorkbook
  const mapped = users.map((u) => ({ name: u.name, employeeId: u.employeeId, department: u.department?.name ?? null }))
  const wb = buildTemplateWorkbook(mapped)
  const buf = workbookToBuffer(wb)
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="attendance-template.xlsx"',
    },
  })
})
