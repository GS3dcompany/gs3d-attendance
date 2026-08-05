import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const users = await db.user.findMany({
    where: { deletedAt: null },
    orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true, name: true, email: true, role: true, employeeId: true, phone: true,
      departmentId: true, designationId: true, shiftId: true, managerId: true,
      joiningDate: true, emergencyContact: true, profilePhoto: true,
      active: true, lastActiveAt: true, createdAt: true, faceRegisteredAt: true,
      department: { select: { name: true } },
      designation: { select: { name: true } },
      shift: { select: { name: true, startTime: true, endTime: true } },
    },
  })
  return NextResponse.json({ users })
})

export const POST = apiHandler(async (req) => {
  const session = await requireAdmin(req)
  const body = await req.json().catch(() => ({}))
  const { name, email, password, employeeId, departmentId, designationId, shiftId, phone, role, joiningDate, emergencyContact, managerId } = body
  if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required')
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')

  const exists = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
  if (exists) throw new HttpError(409, 'A user with this email already exists')
  if (employeeId) {
    const empExists = await db.user.findUnique({ where: { employeeId } })
    if (empExists) throw new HttpError(409, 'Employee ID already in use')
  }

  const user = await db.user.create({
    data: {
      name, email: email.toLowerCase().trim(), password: await hashPassword(password),
      role: role === 'ADMIN' ? 'ADMIN' : 'EMPLOYEE', employeeId: employeeId || null,
      departmentId: departmentId || null, designationId: designationId || null, shiftId: shiftId || null,
      phone: phone || null, joiningDate: joiningDate || null, emergencyContact: emergencyContact || null,
      managerId: managerId || null, passwordChangedAt: new Date(),
    },
    include: { department: true, designation: true },
  })
  // Leave balance for current year
  const year = new Date().getFullYear()
  await db.leaveBalance.create({ data: { userId: user.id, year, casual: 12, sick: 12, paid: 15, earned: 0 } }).catch(() => {})
  await audit('MEMBER_CREATE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${name} (${email})`, 'USER', user.id)
  return NextResponse.json({ user }, { status: 201 })
})
