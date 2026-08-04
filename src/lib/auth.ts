import { cookies } from 'next/headers'
import crypto from 'crypto'
import { db } from './db'

export const SESSION_COOKIE = 'gs3d_session'
const SESSION_SECRET = process.env.SESSION_SECRET || 'gs3d-printing-attendance-secret-key-2024'

export type Role = 'ADMIN' | 'EMPLOYEE'

export interface SessionUser {
  id: string
  name: string
  email: string
  role: Role
  employeeId: string | null
  department: string | null
}

// ---------- Password hashing (scrypt, no extra deps) ----------
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const test = crypto.scryptSync(password, salt, 64).toString('hex')
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex'))
}

// ---------- Session (signed JWT-like token in httpOnly cookie) ----------
function signToken(payload: SessionUser): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url')
  return `${body}.${sig}`
}

function verifyToken(token: string): SessionUser | null {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url')
  if (sig.length !== expected.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as SessionUser
  } catch {
    return null
  }
}

export async function createSession(user: SessionUser) {
  const token = signToken(user)
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
}

export async function destroySession() {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null
  const payload = verifyToken(token)
  if (!payload) return null
  // Verify the user still exists & is active
  const user = await db.user.findUnique({ where: { id: payload.id } })
  if (!user || !user.active) return null
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as Role,
    employeeId: user.employeeId,
    department: user.department,
  }
}

export async function requireUser(): Promise<SessionUser> {
  const s = await getSession()
  if (!s) throw new HttpError(401, 'Unauthorized')
  return s
}

export async function requireAdmin(): Promise<SessionUser> {
  const s = await requireUser()
  if (s.role !== 'ADMIN') throw new HttpError(403, 'Admin access required')
  return s
}

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function toSessionUser(u: {
  id: string
  name: string
  email: string
  role: string
  employeeId: string | null
  department: string | null
}): SessionUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as Role,
    employeeId: u.employeeId,
    department: u.department,
  }
}
