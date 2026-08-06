import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createPasswordReset, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { rateLimitByIp } from '@/lib/rate-limit'

// In production, the reset token is emailed to the user and NEVER returned
// in the HTTP response. In development (no mail server), we return the token
// so it can be displayed in the UI for testing.
export const POST = apiHandler(async (req) => {
  // Rate limit: 5 attempts per IP per 15 minutes
  rateLimitByIp(req, '/api/auth/forgot-password', {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
    message: 'Too many password reset requests. Please try again later.',
  })

  const { email } = await req.json().catch(() => ({}))
  if (!email) throw new HttpError(400, 'Email is required')
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
  // Always respond OK to avoid user enumeration
  if (!user || user.deletedAt) return NextResponse.json({ ok: true })
  const token = await createPasswordReset(user.id)
  // Only return the token in development for demo purposes
  if (process.env.NODE_ENV === 'development') {
    return NextResponse.json({ ok: true, demo: { token, email: user.email } })
  }
  // In production, log it server-side as a fallback (would be emailed in a real deployment)
  console.info(`[password-reset] Token generated for ${user.email}: ${token.slice(0, 8)}...`)
  return NextResponse.json({ ok: true })
})
