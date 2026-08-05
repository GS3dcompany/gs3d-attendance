import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, createSession, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const POST = apiHandler(async (req) => {
  const { email, password, remember } = await req.json().catch(() => ({}))
  if (!email || !password) throw new HttpError(400, 'Email and password are required')

  const user = await db.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: { department: true, designation: true },
  })
  if (!user) throw new HttpError(401, 'Invalid email or password')
  if (!user.active) throw new HttpError(403, 'Account is deactivated. Contact admin.')
  if (user.deletedAt) throw new HttpError(403, 'Account no longer exists.')

  const ok = await verifyPassword(password, user.password)
  if (!ok) throw new HttpError(401, 'Invalid email or password')

  const su = {
    id: user.id, name: user.name, email: user.email, role: user.role as any,
    employeeId: user.employeeId, departmentId: user.departmentId,
    department: user.department?.name ?? null, designation: user.designation?.name ?? null, shiftId: user.shiftId,
  }
  const token = await createSession(su, !!remember)
  await db.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } })
  await audit('LOGIN', { actorId: user.id, actorName: user.name, ip: clientIp(req) }, `Role: ${user.role}`)
  return NextResponse.json({ user: su, token })
})
