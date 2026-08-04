import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const GET = apiHandler(async () => {
  const s = await requireUser()
  const user = await db.user.findUnique({
    where: { id: s.id },
    include: { department: true, designation: true, shift: true },
  })
  if (!user) throw new HttpError(404, 'User not found')
  return NextResponse.json({ user })
})

export const PATCH = apiHandler(async (req) => {
  const s = await requireUser()
  const body = await req.json().catch(() => ({}))
  const { name, phone, emergencyContact, profilePhoto } = body
  await db.user.update({ where: { id: s.id }, data: {
    ...(typeof name === 'string' ? { name } : {}),
    ...(typeof phone === 'string' ? { phone } : {}),
    ...(typeof emergencyContact === 'string' ? { emergencyContact } : {}),
    ...(typeof profilePhoto === 'string' ? { profilePhoto } : {}),
  }})
  await audit('PROFILE_UPDATE', { actorId: s.id, actorName: s.name, ip: clientIp(req) })
  return NextResponse.json({ ok: true })
})
