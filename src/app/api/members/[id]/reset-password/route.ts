import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, hashPassword, bumpSessionVersion, validatePassword, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const POST = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  const { newPassword } = await req.json().catch(() => ({}))
  if (!newPassword) throw new HttpError(400, 'New password is required')
  const pwErr = validatePassword(newPassword)
  if (pwErr) throw new HttpError(400, pwErr)
  const user = await db.user.findUnique({ where: { id } })
  if (!user) throw new HttpError(404, 'Member not found')
  await db.user.update({ where: { id }, data: { password: await hashPassword(newPassword), passwordChangedAt: new Date() } })
  // Bump sessionVersion → immediately invalidates the target user's tokens
  await bumpSessionVersion(id)
  await audit('PASSWORD_RESET_BY_ADMIN', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `Reset password for ${user.name}`, 'USER', id)
  return NextResponse.json({ ok: true })
})
