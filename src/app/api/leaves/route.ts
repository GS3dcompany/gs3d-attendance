import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'
import { notify } from '@/lib/notify'

// GET leave balance + requests. Employee sees own; admin can see all.
export const GET = apiHandler(async (req) => {
  const session = await requireUser(req)
  const { searchParams } = new URL(req.url)
  const scope = searchParams.get('scope') // 'requests' | 'balance' | 'all'
  const year = new Date().getFullYear()
  const isAdmin = session.role === 'ADMIN'

  if (scope === 'requests') {
    const requests = isAdmin
      ? await db.leaveRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { user: { select: { name: true, employeeId: true, departmentId: true, department: { select: { name: true } } } } } })
      : await db.leaveRequest.findMany({ where: { userId: session.id }, orderBy: { createdAt: 'desc' }, take: 50 })
    return NextResponse.json({ requests })
  }

  // balance
  if (isAdmin) {
    const balances = await db.leaveBalance.findMany({ where: { year }, include: { user: { select: { name: true, employeeId: true } } } })
    return NextResponse.json({ balances, year })
  }
  const balance = await db.leaveBalance.findUnique({ where: { userId_year: { userId: session.id, year } } })
  return NextResponse.json({ balance, year })
})

// Apply for leave (employee)
export const POST = apiHandler(async (req) => {
  const session = await requireUser(req)
  const { type, fromDate, toDate, reason } = await req.json().catch(() => ({}))
  if (!type || !fromDate || !toDate || !reason) throw new HttpError(400, 'All fields are required')
  const valid = ['CASUAL', 'SICK', 'PAID', 'EARNED']
  if (!valid.includes(type)) throw new HttpError(400, 'Invalid leave type')

  const lr = await db.leaveRequest.create({ data: { userId: session.id, type, fromDate, toDate, reason } })
  // Notify admins
  const admins = await db.user.findMany({ where: { role: 'ADMIN', deletedAt: null, active: true }, select: { id: true } })
  for (const a of admins) await notify(a.id, 'New leave request', `${session.name} requested ${type} leave from ${fromDate} to ${toDate}`, 'LEAVE')
  await audit('LEAVE_REQUEST', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${type} ${fromDate}→${toDate}`, 'LEAVE', lr.id)
  return NextResponse.json({ request: lr }, { status: 201 })
})
