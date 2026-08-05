import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

// GET /api/attendance?month=YYYY-MM&userId=ID
// Employees can only see their own. Admins can see anyone's or all.
export const GET = apiHandler(async (req) => {
  const session = await requireUser()
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month')
  const userId = searchParams.get('userId')

  let targetUserId = userId || null
  if (session.role !== 'ADMIN') targetUserId = session.id

  const where: { userId?: string; date?: { startsWith: string }; deletedAt: null } = { deletedAt: null }
  if (targetUserId) where.userId = targetUserId
  if (month) where.date = { startsWith: month }

  const records = await db.attendance.findMany({
    where,
    orderBy: { date: 'desc' },
    include:
      session.role === 'ADMIN'
        ? { user: { select: { name: true, employeeId: true, departmentId: true, department: { select: { name: true } } } } }
        : false,
  })
  return NextResponse.json({ records })
})
