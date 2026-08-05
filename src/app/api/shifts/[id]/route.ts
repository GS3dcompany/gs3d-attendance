import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const PATCH = apiHandler(async (req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const item = await db.shift.findUnique({ where: { id } })
  if (!item) throw new HttpError(404, 'Shift not found')
  await db.shift.update({ where: { id }, data: {
    ...(body.name ? { name: body.name } : {}),
    ...(body.startTime ? { startTime: body.startTime } : {}),
    ...(body.endTime ? { endTime: body.endTime } : {}),
    ...(body.graceMinutes !== undefined ? { graceMinutes: Number(body.graceMinutes) } : {}),
    ...(body.halfDayHours !== undefined ? { halfDayHours: Number(body.halfDayHours) } : {}),
    ...(body.overtimeAfter !== undefined ? { overtimeAfter: Number(body.overtimeAfter) } : {}),
  }})
  return NextResponse.json({ ok: true })
})

export const DELETE = apiHandler(async (_req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  const count = await db.user.count({ where: { shiftId: id } })
  if (count > 0) throw new HttpError(400, `Cannot delete: ${count} member(s) are on this shift`)
  await db.shift.delete({ where: { id } })
  return NextResponse.json({ ok: true })
})
