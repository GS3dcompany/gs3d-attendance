import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { consumePasswordReset, hashPassword, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const POST = apiHandler(async (req) => {
  const { token, newPassword } = await req.json().catch(() => ({}))
  if (!token || !newPassword) throw new HttpError(400, 'Token and new password are required')
  if (newPassword.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')
  const userId = await consumePasswordReset(token)
  if (!userId) throw new HttpError(400, 'Invalid or expired reset token')
  await db.user.update({ where: { id: userId }, data: { password: await hashPassword(newPassword), passwordChangedAt: new Date() } })
  return NextResponse.json({ ok: true })
})
