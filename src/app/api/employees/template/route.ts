import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { buildEmployeeTemplateWorkbook, workbookToBuffer } from '@/lib/excel'

export const GET = apiHandler(async () => {
  await requireAdmin()
  const wb = buildEmployeeTemplateWorkbook()
  const buf = workbookToBuffer(wb)
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="employee-import-template.xlsx"',
    },
  })
})
