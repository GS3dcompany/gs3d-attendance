import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, createSession, toSessionUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const POST = apiHandler(async (req) => {
  const { email, password } = await req.json().catch(() => ({}))
  if (!email || !password) throw new HttpError(400, 'Email and password are required')

  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
  if (!user) throw new HttpError(401, 'Invalid email or password')
  if (!user.active) throw new HttpError(403, 'Account is deactivated. Contact admin.')

  const ok = await verifyPassword(password, user.password)
  if (!ok) throw new HttpError(401, 'Invalid email or password')

  await createSession(toSessionUser(user))
  return NextResponse.json({ user: toSessionUser(user) })
})
