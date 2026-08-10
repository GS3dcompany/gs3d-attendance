import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, requireAdmin, validatePassword, HttpError } from '@/lib/auth'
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
      salaryType: true, baseSalary: true, projectRate: true,
      active: true, lastActiveAt: true, createdAt: true, faceRegisteredAt: true,
      department: { select: { name: true } },
      designation: { select: { name: true } },
      shift: { select: { name: true, startTime: true, endTime: true } },
    },
  })
  // Flatten nested objects so the frontend can use simple strings
  const flat = users.map(u => ({
    ...u,
    department: u.department?.name ?? null,
    designation: u.designation?.name ?? null,
    shift: u.shift?.name ?? null,
    faceRegistered: !!u.faceRegisteredAt,
  }))
  return NextResponse.json({ users: flat })
})

export const POST = apiHandler(async (req) => {
  const session = await requireAdmin(req)
  const body = await req.json().catch(() => ({}))
  const { name, email, password, employeeId, departmentId, designationId, shiftId, phone, role, joiningDate, emergencyContact, managerId, salaryType, baseSalary, projectRate } = body
  if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required')
  const pwErr = validatePassword(password)
  if (pwErr) throw new HttpError(400, pwErr)

  const exists = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
  if (exists) throw new HttpError(409, 'A user with this email already exists')
  if (employeeId) {
    const empExists = await db.user.findUnique({ where: { employeeId } })
    if (empExists) throw new HttpError(409, 'Employee ID already in use')
  }

  const user = await db.user.create({
    data: {
      name, email: email.toLowerCase().trim(), password: await hashPassword(password),
      role: ['ADMIN', 'EMPLOYEE', 'MANAGER', 'FREELANCER'].includes(role) ? role : 'EMPLOYEE', employeeId: employeeId || null,
      departmentId: departmentId || null, designationId: designationId || null, shiftId: shiftId || null,
      phone: phone || null, joiningDate: joiningDate || null, emergencyContact: emergencyContact || null,
      managerId: managerId || null, passwordChangedAt: new Date(),
      salaryType: (() => {
        const validRole = ['ADMIN', 'EMPLOYEE', 'MANAGER', 'FREELANCER'].includes(role) ? role : 'EMPLOYEE'
        const validType = ['MONTHLY', 'HOURLY', 'PROJECT'].includes(salaryType) ? salaryType : 'MONTHLY'
        if ((validType === 'HOURLY' || validType === 'PROJECT') && validRole !== 'FREELANCER') return 'MONTHLY'
        return validType
      })(),
      baseSalary: typeof baseSalary === 'number' && baseSalary >= 0 ? baseSalary : 0,
      projectRate: typeof projectRate === 'number' && projectRate >= 0 ? projectRate : 0,
    },
    include: { department: true, designation: true },
  })
  // Leave balance for current year (skip for freelancers)
  if (user.role !== 'FREELANCER') {
    const year = new Date().getFullYear()
    await db.leaveBalance.create({ data: { userId: user.id, year, casual: 12, sick: 12, paid: 15, earned: 0 } }).catch(() => {})
  }
  await audit('MEMBER_CREATE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${name} (${email})`, 'USER', user.id)
  // Flatten the response to match GET format (whitelist only — never spread the
  // full Prisma record, which carries password/registrationSelfie/faceDescriptor)
  const flat = {
    id: user.id, name: user.name, email: user.email, role: user.role, employeeId: user.employeeId,
    phone: user.phone, departmentId: user.departmentId, designationId: user.designationId,
    shiftId: user.shiftId, managerId: user.managerId, joiningDate: user.joiningDate,
    emergencyContact: user.emergencyContact, salaryType: user.salaryType, baseSalary: user.baseSalary,
    projectRate: user.projectRate, active: user.active, lastActiveAt: user.lastActiveAt,
    createdAt: user.createdAt, faceRegistered: !!user.faceRegisteredAt,
    department: user.department?.name ?? null,
    designation: user.designation?.name ?? null,
    shift: null,
  }
  return NextResponse.json({ user: flat }, { status: 201 })
})
