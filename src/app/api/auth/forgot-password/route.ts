import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createPasswordReset, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { rateLimitByIp } from '@/lib/rate-limit'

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

  // Always respond with the same generic message — never leak token or user existence.
  // In production: token would be emailed. In dev: token is logged server-side.
  if (user && !user.deletedAt) {
    const token = await createPasswordReset(user.id)
    // Server-side log for development (never expose in HTTP response)
    console.info(`[password-reset] Token generated for ${user.email}: ${token.slice(0, 8)}...`)
  }

  return NextResponse.json({ ok: true, message: 'If the email exists, a password reset link has been sent.' })
})
