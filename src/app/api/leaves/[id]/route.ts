import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'
import { notify } from '@/lib/notify'

// Approve / reject leave request
export const PATCH = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  const { status } = await req.json().catch(() => ({}))
  if (!['APPROVED', 'REJECTED'].includes(status)) throw new HttpError(400, 'Invalid status')
  const lr = await db.leaveRequest.findUnique({ where: { id } })
  if (!lr) throw new HttpError(404, 'Leave request not found')
  // Prevent re-processing an already-decided request (avoids double-counting balance)
  if (lr.status !== 'PENDING') throw new HttpError(400, `This request has already been ${lr.status.toLowerCase()}`)

  await db.leaveRequest.update({ where: { id }, data: { status, approverId: session.id } })

  // Adjust leave balance on approval (only once — guarded by PENDING check above)
  if (status === 'APPROVED') {
    const days = Math.max(1, Math.round((new Date(lr.toDate).getTime() - new Date(lr.fromDate).getTime()) / 86400000) + 1)
    const year = new Date(lr.fromDate).getFullYear()
    const balance = await db.leaveBalance.findUnique({ where: { userId_year: { userId: lr.userId, year } } })
    if (balance) {
      const field = lr.type === 'CASUAL' ? 'casual' : lr.type === 'SICK' ? 'sick' : lr.type === 'PAID' ? 'paid' : 'earned'
      const cur = (balance as any)[field] as number
      await db.leaveBalance.update({ where: { id: balance.id }, data: { [field]: Math.max(0, cur - days) } })
    }
    await notify(lr.userId, 'Leave approved', `Your ${lr.type} leave (${lr.fromDate} → ${lr.toDate}) was approved.`, 'LEAVE')
  } else {
    await notify(lr.userId, 'Leave rejected', `Your ${lr.type} leave (${lr.fromDate} → ${lr.toDate}) was rejected.`, 'LEAVE')
  }
  await audit('LEAVE_DECISION', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${status} request ${id}`, 'LEAVE', id)
  return NextResponse.json({ ok: true })
})
