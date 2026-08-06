import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { consumePasswordReset, hashPassword, bumpSessionVersion, validatePassword, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { rateLimitByIp } from '@/lib/rate-limit'

export const POST = apiHandler(async (req) => {
  // Rate limit: 5 attempts per IP per 15 minutes
  rateLimitByIp(req, '/api/auth/reset-password', {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
    message: 'Too many reset attempts. Please try again later.',
  })

  const { token, newPassword } = await req.json().catch(() => ({}))
  if (!token || !newPassword) throw new HttpError(400, 'Token and new password are required')
  const pwErr = validatePassword(newPassword)
  if (pwErr) throw new HttpError(400, pwErr)
  const userId = await consumePasswordReset(token)
  if (!userId) throw new HttpError(400, 'Invalid or expired reset token')
  await db.user.update({ where: { id: userId }, data: { password: await hashPassword(newPassword), passwordChangedAt: new Date() } })
  // Bump sessionVersion → immediately invalidates all existing access tokens
  await bumpSessionVersion(userId)
  return NextResponse.json({ ok: true })
})
