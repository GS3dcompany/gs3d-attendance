import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

// PATCH /api/payroll/[id] — update status, notes, bonus
export const PATCH = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const record = await db.payrollRecord.findUnique({ where: { id } })
  if (!record) throw new HttpError(404, 'Payroll record not found')

  const updateData: any = {}

  if (typeof body.status === 'string' && ['DRAFT', 'APPROVED', 'PAID'].includes(body.status)) {
    updateData.status = body.status
    if (body.status === 'PAID') updateData.paidAt = new Date()
  }
  if (typeof body.notes === 'string') updateData.notes = body.notes
  if (typeof body.bonus === 'number') {
    updateData.bonus = body.bonus
    // Recalculate net pay with bonus
    updateData.netPay = Math.round((record.basePay - record.leaveDeduction - record.absentDeduction + record.overtimePay + body.bonus) * 100) / 100
    // For freelancer total pay with bonus
    if (record.totalPay > 0) {
      updateData.totalPay = Math.round((record.totalPay + body.bonus) * 100) / 100
      updateData.netPay = updateData.totalPay
    }
  }

  await db.payrollRecord.update({ where: { id }, data: updateData })
  await audit('PAYROLL_UPDATE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${record.month} — ${body.status || 'updated'}`, 'PAYROLL', id)
  return NextResponse.json({ ok: true })
})
