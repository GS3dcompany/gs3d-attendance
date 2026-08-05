import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const GET = apiHandler(async (req) => {
  const s = await requireUser(req)
  const user = await db.user.findUnique({
    where: { id: s.id },
    select: {
      id: true, name: true, email: true, role: true, employeeId: true, phone: true,
      departmentId: true, designationId: true, shiftId: true, managerId: true,
      joiningDate: true, emergencyContact: true, profilePhoto: true,
      active: true, createdAt: true,
      department: { select: { name: true } },
      designation: { select: { name: true } },
      shift: { select: { name: true, startTime: true, endTime: true } },
    },
  })
  if (!user) throw new HttpError(404, 'User not found')
  return NextResponse.json({ user })
})

export const PATCH = apiHandler(async (req) => {
  const s = await requireUser(req)
  const body = await req.json().catch(() => ({}))
  const { name, phone, emergencyContact, profilePhoto } = body
  await db.user.update({ where: { id: s.id }, data: {
    ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
    ...(typeof phone === 'string' ? { phone } : {}),
    ...(typeof emergencyContact === 'string' ? { emergencyContact } : {}),
    ...(typeof profilePhoto === 'string' ? { profilePhoto } : {}),
  }})
  await audit('PROFILE_UPDATE', { actorId: s.id, actorName: s.name, ip: clientIp(req) })
  return NextResponse.json({ ok: true })
})
