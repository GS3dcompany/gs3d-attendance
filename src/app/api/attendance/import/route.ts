import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { parseAttendanceFile, importRows } from '@/lib/excel'

export const POST = apiHandler(async (req) => {
  await requireAdmin(req)
  const formData = await req.formData().catch(() => null)
  if (!formData) throw new HttpError(400, 'Expected multipart form data')
  const file = formData.get('file')
  if (!file || !(file instanceof File)) throw new HttpError(400, 'No file uploaded')

  const name = file.name.toLowerCase()
  if (!name.endsWith('.xlsx') && !name.endsWith('.xls') && !name.endsWith('.csv')) {
    throw new HttpError(400, 'Only .xlsx, .xls or .csv files are supported')
  }

  const rows = await parseAttendanceFile(file)
  if (rows.length === 0) throw new HttpError(400, 'No data rows found in the file')
  const result = await importRows(rows)
  return NextResponse.json(result)
})
