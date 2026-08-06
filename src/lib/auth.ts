import { cookies } from 'next/headers'
import crypto from 'crypto'
import { db } from './db'

export const SESSION_COOKIE = 'gs3d_session'
export const REFRESH_COOKIE = 'gs3d_refresh'
const SESSION_SECRET = process.env.SESSION_SECRET
if (!SESSION_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('SESSION_SECRET environment variable must be set in production')
}
const EFFECTIVE_SECRET = SESSION_SECRET || 'dev-only-insecure-secret-key'
const SESSION_TTL = 60 * 120 // 2 hour access window
const REFRESH_TTL = 60 * 60 * 24 * 30 // 30 days

export type Role = 'ADMIN' | 'EMPLOYEE' | 'MANAGER' | 'FREELANCER'

export interface SessionUser {
  id: string
  name: string
  email: string
  role: Role
  employeeId: string | null
  departmentId: string | null
  department: string | null
  designation: string | null
  shiftId: string | null
  sv?: number // sessionVersion — embedded in token for immediate revocation
}

// ---------- Password policy ----------
const MIN_PASSWORD_LENGTH = 8

/**
 * Validate password strength:
 * - Minimum 8 characters
 * - At least one letter (a-zA-Z)
 * - At least one digit (0-9)
 * Returns an error message if invalid, or null if valid.
 */
export function validatePassword(password: string): string | null {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
  }
  if (!/[a-zA-Z]/.test(password)) {
    return 'Password must contain at least one letter'
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one digit'
  }
  return null
}

// ---------- Password hashing (scrypt) ----------
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const test = crypto.scryptSync(password, salt, 64).toString('hex')
  const hashBuf = Buffer.from(hash, 'hex')
  const testBuf = Buffer.from(test, 'hex')
  // Guard against length mismatch (would throw RangeError from timingSafeEqual)
  if (hashBuf.length !== testBuf.length) return false
  return crypto.timingSafeEqual(hashBuf, testBuf)
}

// ---------- Tokens ----------
interface AccessPayload {
  sub: string
  u: SessionUser
  typ: string
  exp: number
}

function signToken(payload: { [k: string]: unknown }, ttl: number): string {
  const body = { ...payload, exp: Date.now() + ttl * 1000 }
  const b = Buffer.from(JSON.stringify(body)).toString('base64url')
  const sig = crypto.createHmac('sha256', EFFECTIVE_SECRET).update(b).digest('base64url')
  return `${b}.${sig}`
}

function verifyToken<T = { [k: string]: unknown }>(token: string): T | null {
  const [b, sig] = token.split('.')
  if (!b || !sig) return null
  const expected = crypto.createHmac('sha256', EFFECTIVE_SECRET).update(b).digest('base64url')
  if (sig.length !== expected.length) return null
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  } catch {
    return null
  }
  try {
    const payload = JSON.parse(Buffer.from(b, 'base64url').toString('utf-8'))
    if (payload.exp && Date.now() > payload.exp) return null
    return payload as T
  } catch {
    return null
  }
}

// ---------- Sessions ----------

/**
 * Create a new session with access + refresh tokens.
 * If `existingFamily` is provided, the new refresh token joins that family (for rotation).
 * Otherwise, a new family is generated (fresh login).
 */
export async function createSession(
  user: SessionUser,
  sessionVersion: number = 0,
  existingFamily?: string,
): Promise<string> {
  // Embed sessionVersion in the access token for immediate invalidation
  const userWithSv = { ...user, sv: sessionVersion }
  const access = signToken({ sub: user.id, u: userWithSv, typ: 'access' }, SESSION_TTL)

  // Generate refresh token
  const refreshToken = crypto.randomBytes(32).toString('hex')
  const refreshHash = hashToken(refreshToken)
  const family = existingFamily || crypto.randomUUID()

  await db.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: refreshHash,
      tokenFamily: family,
      expiresAt: new Date(Date.now() + REFRESH_TTL * 1000),
    },
  })

  const store = await cookies()
  store.set(SESSION_COOKIE, access, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: SESSION_TTL,
  })
  store.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: REFRESH_TTL,
  })

  return access
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function destroySession() {
  const store = await cookies()
  const refresh = store.get(REFRESH_COOKIE)?.value
  if (refresh) {
    const hash = hashToken(refresh)
    // Revoke the specific token
    await db.refreshToken.updateMany({ where: { tokenHash: hash }, data: { revokedAt: new Date() } }).catch(() => {})
  }
  store.delete(SESSION_COOKIE)
  store.delete(REFRESH_COOKIE)
}

/**
 * Validate an access token and check sessionVersion against the user's current version.
 * Returns null if the token is invalid, expired, or the sessionVersion is stale.
 */
async function validateAccessToken(payload: AccessPayload): Promise<SessionUser | null> {
  if (!payload?.u) return null
  const user = await db.user.findUnique({ where: { id: payload.u.id } })
  if (!user || !user.active || user.deletedAt) return null

  // sessionVersion check — if the token's version is older than the user's current,
  // the token was issued before a role change / deactivation / password reset → reject
  const tokenSv = (payload.u as any).sv ?? 0
  if (tokenSv < user.sessionVersion) return null

  return hydrate(user)
}

export async function getSessionFromRequest(req: Request): Promise<SessionUser | null> {
  // Check Authorization header first (bearer token fallback for iframe/sandboxed envs)
  const authHeader = req.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7)
    const payload = verifyToken<AccessPayload>(token)
    if (payload) {
      return validateAccessToken(payload)
    }
  }
  return null
}

/**
 * Revoke all refresh tokens in a family (reuse detection / full session kill).
 */
async function revokeTokenFamily(family: string) {
  if (!family) return
  await db.refreshToken.updateMany({
    where: { tokenFamily: family, revokedAt: null },
    data: { revokedAt: new Date() },
  }).catch(() => {})
}

/**
 * Rotate a refresh token: revoke the old one and issue a new one in the same family.
 * Called during transparent refresh in getSession().
 */
async function rotateRefreshToken(oldHash: string, userId: string, family: string) {
  // Revoke the presented (old) token
  await db.refreshToken.updateMany({
    where: { tokenHash: oldHash },
    data: { revokedAt: new Date() },
  }).catch(() => {})

  // Issue a new refresh token in the same family
  const newToken = crypto.randomBytes(32).toString('hex')
  const newHash = hashToken(newToken)

  await db.refreshToken.create({
    data: {
      userId,
      tokenHash: newHash,
      tokenFamily: family,
      expiresAt: new Date(Date.now() + REFRESH_TTL * 1000),
    },
  })

  const store = await cookies()
  store.set(REFRESH_COOKIE, newToken, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: REFRESH_TTL,
  })
}

export async function getSession(req?: Request): Promise<SessionUser | null> {
  // First try bearer token from request (reliable fallback for iframe/sandbox)
  if (req) {
    const fromReq = await getSessionFromRequest(req)
    if (fromReq) return fromReq
  }
  // Then try session cookie
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (token) {
    const payload = verifyToken<AccessPayload>(token)
    if (payload) {
      const su = await validateAccessToken(payload)
      if (su) return su
    }
  }

  // ---- Refresh token path (with rotation + reuse detection) ----
  const refresh = store.get(REFRESH_COOKIE)?.value
  if (!refresh) return null

  const hash = hashToken(refresh)
  const rt = await db.refreshToken.findUnique({ where: { tokenHash: hash } })

  // Token not found or expired → no session
  if (!rt || rt.expiresAt <= new Date()) return null

  // REUSE DETECTION: if the token is already revoked, someone else used it before us
  if (rt.revokedAt) {
    console.warn(`[auth] Refresh token reuse detected (family=${rt.tokenFamily}, userId=${rt.userId})`)
    // Revoke the entire token family to kill the session
    await revokeTokenFamily(rt.tokenFamily)
    // Clear cookies
    store.delete(SESSION_COOKIE)
    store.delete(REFRESH_COOKIE)
    return null
  }

  // Normal rotation path: token is valid, not revoked
  const user = await db.user.findUnique({ where: { id: rt.userId } })
  if (!user || !user.active || user.deletedAt) return null

  const su = await hydrate(user)

  // Rotate: revoke old refresh token, issue new one in same family
  await rotateRefreshToken(hash, user.id, rt.tokenFamily)

  // Issue a new access token (with current sessionVersion)
  const access = signToken(
    { sub: user.id, u: { ...su, sv: user.sessionVersion }, typ: 'access' },
    SESSION_TTL,
  )
  store.set(SESSION_COOKIE, access, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', maxAge: SESSION_TTL,
  })

  return su
}

export async function requireUser(req?: Request): Promise<SessionUser> {
  const s = await getSession(req)
  if (!s) throw new HttpError(401, 'Unauthorized')
  // touch lastActive
  db.user.update({ where: { id: s.id }, data: { lastActiveAt: new Date() } }).catch(() => {})
  return s
}

export async function requireAdmin(req?: Request): Promise<SessionUser> {
  const s = await requireUser(req)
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

export async function toSessionUser(u: {
  id: string; name: string; email: string; role: string; employeeId: string | null;
  departmentId: string | null; designationId: string | null; shiftId: string | null;
}): Promise<SessionUser> {
  return hydrate(u as any)
}

// hydrate with joined department/designation names
async function hydrate(u: {
  id: string; name: string; email: string; role: string; employeeId: string | null;
  departmentId: string | null; designationId: string | null; shiftId: string | null;
}): Promise<SessionUser> {
  let department: string | null = null
  let designation: string | null = null
  if (u.departmentId) {
    const d = await db.department.findUnique({ where: { id: u.departmentId } })
    department = d?.name ?? null
  }
  if (u.designationId) {
    const dg = await db.designation.findUnique({ where: { id: u.designationId } })
    designation = dg?.name ?? null
  }
  return {
    id: u.id, name: u.name, email: u.email, role: u.role as Role,
    employeeId: u.employeeId, departmentId: u.departmentId, department, designation, shiftId: u.shiftId,
  }
}

// Exported for callers that already have a hydrated record
export function toSessionUserSync(u: {
  id: string; name: string; email: string; role: string; employeeId: string | null;
  departmentId: string | null; department?: string | null; designation?: string | null; shiftId: string | null;
}, department?: string | null, designation?: string | null): SessionUser {
  return {
    id: u.id, name: u.name, email: u.email, role: u.role as Role,
    employeeId: u.employeeId, departmentId: u.departmentId,
    department: u.department ?? department ?? null,
    designation: u.designation ?? designation ?? null,
    shiftId: u.shiftId,
  }
}

// ---------- Session Version Management ----------

/**
 * Bump the user's sessionVersion by 1.
 * Call this whenever an admin changes a user's role, deactivates an account,
 * or the user changes/resets their password.
 * This immediately invalidates all existing access tokens for this user.
 */
export async function bumpSessionVersion(userId: string): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
  }).catch(() => {})
}

// ---------- Password reset tokens ----------
export async function createPasswordReset(userId: string): Promise<string> {
  const token = crypto.randomBytes(24).toString('hex')
  await db.passwordReset.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) },
  })
  return token
}

export async function consumePasswordReset(token: string): Promise<string | null> {
  const hash = hashToken(token)
  const pr = await db.passwordReset.findUnique({ where: { tokenHash: hash } })
  if (!pr || pr.usedAt || pr.expiresAt < new Date()) return null
  await db.passwordReset.update({ where: { id: pr.id }, data: { usedAt: new Date() } })
  return pr.userId
}
