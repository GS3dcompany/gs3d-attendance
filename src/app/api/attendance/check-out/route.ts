import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { todayKey, calcStatus, calcWorkHours } from '@/lib/attendance'

export const POST = apiHandler(async (req) => {
  const session = await requireUser()
  const { selfie } = await req.json().catch(() => ({}))
  if (!selfie || typeof selfie !== 'string') throw new HttpError(400, 'Selfie is required to check out')
  if (!selfie.startsWith('data:image/')) throw new HttpError(400, 'Invalid selfie data')

  const key = todayKey()
  const now = new Date().toISOString()

  const existing = await db.attendance.findUnique({
    where: { userId_date: { userId: session.id, date: key } },
  })
  if (!existing || !existing.checkIn) {
    throw new HttpError(400, 'You must check in first before checking out')
  }
  if (existing.checkOut) {
    throw new HttpError(409, 'You have already checked out today')
  }

  const workHours = calcWorkHours(existing.checkIn, now)
  const status = calcStatus(existing.checkIn, now)

  const record = await db.attendance.update({
    where: { id: existing.id },
    data: { checkOut: now, selfieOut: selfie, workHours, status },
  })
  return NextResponse.json({ record })
})
