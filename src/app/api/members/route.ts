import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, requireAdmin, toSessionUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async () => {
  await requireAdmin()
  const users = await db.user.findMany({
    orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      employeeId: true,
      department: true,
      phone: true,
      active: true,
      createdAt: true,
    },
  })
  return NextResponse.json({ users })
})

export const POST = apiHandler(async (req) => {
  await requireAdmin()
  const body = await req.json().catch(() => ({}))
  const { name, email, password, employeeId, department, phone, role } = body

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
      name,
      email: email.toLowerCase().trim(),
      password: await hashPassword(password),
      role: role === 'ADMIN' ? 'ADMIN' : 'EMPLOYEE',
      employeeId: employeeId || null,
      department: department || null,
      phone: phone || null,
    },
  })
  return NextResponse.json({ user: toSessionUser(user) }, { status: 201 })
})
