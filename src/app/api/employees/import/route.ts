import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, hashPassword, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { parseEmployeeFile, importEmployees } from '@/lib/excel'
import { audit, clientIp } from '@/lib/audit'

export const POST = apiHandler(async (req) => {
  const session = await requireAdmin(req)
  const formData = await req.formData().catch(() => null)
  if (!formData) throw new HttpError(400, 'Expected multipart form data')
  const file = formData.get('file')
  if (!file || !(file instanceof File)) throw new HttpError(400, 'No file uploaded')
  const name = file.name.toLowerCase()
  if (!name.endsWith('.xlsx') && !name.endsWith('.xls') && !name.endsWith('.csv')) throw new HttpError(400, 'Only .xlsx, .xls or .csv files are supported')
  const defaultPassword = (formData.get('defaultPassword') as string) || 'employee123'
  const rows = await parseEmployeeFile(file)
  if (rows.length === 0) throw new HttpError(400, 'No valid employee rows found')
  const result = await importEmployees(rows, defaultPassword)
  await audit('EMPLOYEE_IMPORT', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `Imported ${result.imported}, skipped ${result.skipped}`)
  return NextResponse.json(result)
})
