import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

// DELETE — admin only. Employees cannot delete attendance data.
export const DELETE = apiHandler(async (_req, { params }) => {
  await requireAdmin()
  const { id } = await params
  const record = await db.attendance.findUnique({ where: { id } })
  if (!record) throw new HttpError(404, 'Attendance record not found')
  await db.attendance.delete({ where: { id } })
  return NextResponse.json({ ok: true })
})
