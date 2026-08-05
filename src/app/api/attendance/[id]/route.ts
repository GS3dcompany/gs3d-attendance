import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

// Soft delete (move to recycle bin). Permanent purge is via /api/recycle-bin.
export const DELETE = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  const record = await db.attendance.findUnique({ where: { id } })
  if (!record) throw new HttpError(404, 'Attendance record not found')
  if (record.deletedAt) throw new HttpError(400, 'Record already in recycle bin')
  await db.attendance.update({ where: { id }, data: { deletedAt: new Date() } })
  await audit('ATTENDANCE_DELETE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `date=${record.date}`, 'ATTENDANCE', id)
  return NextResponse.json({ ok: true })
})
