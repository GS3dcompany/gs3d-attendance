import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

// GET /api/attendance?month=YYYY-MM&userId=ID
// Employees can only see their own. Admins can see anyone's or all.
export const GET = apiHandler(async (req) => {
  const session = await requireUser()
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month') // YYYY-MM
  const userId = searchParams.get('userId')

  // Enforce scope: non-admins can only query their own records.
  // Admins with no userId get ALL records; admins with userId get that user's.
  let targetUserId = userId || null
  if (session.role !== 'ADMIN') {
    targetUserId = session.id
  }

  const where: { userId?: string; date?: { startsWith: string } } = {}
  if (targetUserId) where.userId = targetUserId
  if (month) where.date = { startsWith: month }

  const records = await db.attendance.findMany({
    where,
    orderBy: { date: 'desc' },
    include:
      session.role === 'ADMIN'
        ? { user: { select: { name: true, employeeId: true, department: true } } }
        : false,
  })

  return NextResponse.json({ records })
})
