import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async (req) => {
  await requireUser(req)
  const shifts = await db.shift.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { members: true } } } })
  return NextResponse.json({ shifts })
})

export const POST = apiHandler(async (req) => {
  await requireAdmin(req)
  const { name, startTime, endTime, graceMinutes, halfDayHours, overtimeAfter } = await req.json().catch(() => ({}))
  if (!name || !startTime || !endTime) throw new HttpError(400, 'Name, start and end time are required')
  const exists = await db.shift.findUnique({ where: { name } })
  if (exists) throw new HttpError(409, 'Shift already exists')
  const item = await db.shift.create({ data: { name, startTime, endTime, graceMinutes: graceMinutes ?? 0, halfDayHours: halfDayHours ?? 5, overtimeAfter: overtimeAfter ?? 9 } })
  return NextResponse.json({ shift: item }, { status: 201 })
})
