import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

// GET /api/attendance?month=YYYY-MM&userId=ID&status=STATUS&page=1&limit=15
// Employees can only see their own. Admins can see anyone's or all.
export const GET = apiHandler(async (req) => {
  const session = await requireUser(req)
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month')
  const userId = searchParams.get('userId')
  const status = searchParams.get('status')
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 50))

  let targetUserId = userId || null
  if (session.role !== 'ADMIN') targetUserId = session.id

  const where: { userId?: string; date?: { startsWith: string }; status?: string; deletedAt: null } = { deletedAt: null }
  if (targetUserId) where.userId = targetUserId
  if (month) where.date = { startsWith: month }
  if (status && status !== 'all') where.status = status

  const [records, total] = await Promise.all([
    db.attendance.findMany({
      where,
      orderBy: { date: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      ...(session.role === 'ADMIN'
        ? { include: { user: { select: { name: true, employeeId: true, departmentId: true, department: { select: { name: true } } } } } }
        : {}),
    }),
    db.attendance.count({ where }),
  ])
  return NextResponse.json({ records, total })
})
