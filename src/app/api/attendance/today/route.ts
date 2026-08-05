import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { todayKey } from '@/lib/attendance'

export const GET = apiHandler(async (req) => {
  const session = await requireUser(req)
  const key = todayKey()
  const record = await db.attendance.findUnique({
    where: { userId_date: { userId: session.id, date: key } },
  })
  return NextResponse.json({ record })
})
