import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, verifyPassword, hashPassword, bumpSessionVersion, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const POST = apiHandler(async (req) => {
  const s = await requireUser(req)
  const { currentPassword, newPassword } = await req.json().catch(() => ({}))
  if (!currentPassword || !newPassword) throw new HttpError(400, 'Current and new password are required')
  if (newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters')

  const user = await db.user.findUnique({ where: { id: s.id } })
  if (!user) throw new HttpError(404, 'User not found')
  const ok = await verifyPassword(currentPassword, user.password)
  if (!ok) throw new HttpError(401, 'Current password is incorrect')

  await db.user.update({ where: { id: s.id }, data: { password: await hashPassword(newPassword), passwordChangedAt: new Date() } })
  // Bump sessionVersion → immediately invalidates all existing access tokens
  await bumpSessionVersion(s.id)
  await audit('PASSWORD_CHANGE', { actorId: s.id, actorName: s.name, ip: clientIp(req) })
  return NextResponse.json({ ok: true })
})
