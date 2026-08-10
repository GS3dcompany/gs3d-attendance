import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, validatePassword, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const POST = apiHandler(async (req) => {
  const body = await req.json().catch(() => ({}))
  const { token, name, password } = body

  if (!token || !name || !password) throw new HttpError(400, 'Token, name and password are required')

  const invitation = await db.invitation.findUnique({ where: { token } })
  if (!invitation) throw new HttpError(404, 'Invalid invitation link')
  if (invitation.status !== 'PENDING') throw new HttpError(400, 'This invitation has already been used')
  if (invitation.expiresAt < new Date()) throw new HttpError(400, 'This invitation has expired')

  const pwErr = validatePassword(password)
  if (pwErr) throw new HttpError(400, pwErr)

  const existing = await db.user.findUnique({ where: { email: invitation.email } })
  if (existing) throw new HttpError(409, 'An account with this email already exists')

  const user = await db.user.create({
    data: {
      name: name.trim(),
      email: invitation.email,
      password: await hashPassword(password),
      role: invitation.role,
      departmentId: invitation.departmentId,
      designationId: invitation.designationId,
      shiftId: invitation.shiftId,
      managerId: invitation.managerId,
      passwordChangedAt: new Date(),
    },
    include: { department: true, designation: true },
  })

  if (user.role !== 'FREELANCER') {
    const year = new Date().getFullYear()
    await db.leaveBalance.create({ data: { userId: user.id, year, casual: 12, sick: 12, paid: 15, earned: 0 } }).catch(() => {})
  }

  await db.invitation.update({
    where: { id: invitation.id },
    data: { status: 'ACCEPTED', acceptedAt: new Date() },
  })

  const flat = {
    id: user.id, name: user.name, email: user.email, role: user.role,
    employeeId: user.employeeId, departmentId: user.departmentId,
    department: user.department?.name ?? null, designation: user.designation?.name ?? null, shiftId: user.shiftId,
  }

  return NextResponse.json({ user: flat }, { status: 201 })
})
