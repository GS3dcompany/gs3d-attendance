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

  // Validate type
  const valid = ['CASUAL', 'SICK', 'PAID', 'EARNED']
  if (!valid.includes(type)) throw new HttpError(400, 'Invalid leave type')

  // Validate date format (YYYY-MM-DD)
  const dateRe = /^\d{4}-\d{2}-\d{2}$/
  if (!dateRe.test(fromDate) || !dateRe.test(toDate)) {
    throw new HttpError(400, 'Dates must be in YYYY-MM-DD format')
  }

  const from = new Date(fromDate)
  const to = new Date(toDate)

  // Validate date range
  if (from > to) {
    throw new HttpError(400, 'Start date cannot be after end date')
  }

  // Reject leave applications starting in the past
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (from < today) {
    throw new HttpError(400, 'Cannot apply for leave starting in the past')
  }

  // Calculate working days requested (respecting weekends — using default work week)
  const workDays = [1, 2, 3, 4, 5] // Mon-Fri by default
  let requestedDays = 0
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    if (workDays.includes(d.getDay())) requestedDays++
  }
  // At least 1 day even if the range falls on weekends
  requestedDays = Math.max(1, requestedDays)

  // Check remaining leave balance
  const year = from.getFullYear()
  const balance = await db.leaveBalance.findUnique({ where: { userId_year: { userId: session.id, year } } })
  if (balance) {
    const field = type === 'CASUAL' ? 'casual' : type === 'SICK' ? 'sick' : type === 'PAID' ? 'paid' : 'earned'
    const remaining = (balance as any)[field] as number
    if (remaining < requestedDays) {
      throw new HttpError(400, `Insufficient ${type.toLowerCase()} leave balance. You have ${remaining} day(s) remaining but requested ${requestedDays} day(s).`)
    }
  }

  const lr = await db.leaveRequest.create({ data: { userId: session.id, type, fromDate, toDate, reason } })
  // Notify admins
  const admins = await db.user.findMany({ where: { role: 'ADMIN', deletedAt: null, active: true }, select: { id: true } })
  for (const a of admins) await notify(a.id, 'New leave request', `${session.name} requested ${type} leave from ${fromDate} to ${toDate}`, 'LEAVE')
  await audit('LEAVE_REQUEST', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${type} ${fromDate}→${toDate}`, 'LEAVE', lr.id)
  return NextResponse.json({ request: lr }, { status: 201 })
})
