import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { todayKey, calcStatus } from '@/lib/attendance'

export const POST = apiHandler(async (req) => {
  const session = await requireUser()
  const { selfie } = await req.json().catch(() => ({}))
  if (!selfie || typeof selfie !== 'string') throw new HttpError(400, 'Selfie is required to check in')
  if (!selfie.startsWith('data:image/')) throw new HttpError(400, 'Invalid selfie data')

  const key = todayKey()
  const now = new Date().toISOString()

  const existing = await db.attendance.findUnique({
    where: { userId_date: { userId: session.id, date: key } },
  })
  if (existing && existing.checkIn) {
    throw new HttpError(409, 'You have already checked in today')
  }

  const status = calcStatus(now, null)
  const record = await db.attendance.upsert({
    where: { userId_date: { userId: session.id, date: key } },
    create: {
      userId: session.id,
      date: key,
      checkIn: now,
      selfieIn: selfie,
      status,
      source: 'SELFIE',
    },
    update: {
      checkIn: now,
      selfieIn: selfie,
      status,
    },
  })
  return NextResponse.json({ record })
})
