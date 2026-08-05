import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createPasswordReset, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

// In a production system this would email the token. In this environment
// (no mail server) we return the OTP/token so the UI can display it for demo.
export const POST = apiHandler(async (req) => {
  const { email } = await req.json().catch(() => ({}))
  if (!email) throw new HttpError(400, 'Email is required')
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
  // Always respond OK to avoid user enumeration
  if (!user || user.deletedAt) return NextResponse.json({ ok: true, demo: null })
  const token = await createPasswordReset(user.id)
  return NextResponse.json({ ok: true, demo: { token, email: user.email } })
})
