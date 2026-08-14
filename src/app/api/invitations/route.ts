import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, validatePassword, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

import crypto from 'node:crypto'

function randomToken() {
  return crypto.randomUUID().replace(/-/g, '') + crypto.randomBytes(16).toString('hex')
}

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const url = new URL(req.url)
  const email = url.searchParams.get('email')
  const status = url.searchParams.get('status') || 'PENDING'

  const where: any = {}
  if (email) where.email = { contains: email, mode: 'insensitive' }
  if (status) where.status = status

  const invitations = await db.invitation.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, email: true, role: true, status: true,
      departmentId: true, designationId: true, shiftId: true,
      managerId: true, expiresAt: true, acceptedAt: true,
      createdBy: true, createdAt: true,
    },
  })

  return NextResponse.json({ invitations })
})

export const POST = apiHandler(async (req) => {
  const session = await requireAdmin(req)
  const body = await req.json().catch(() => ({}))
  const { email, role, departmentId, designationId, shiftId, managerId } = body

  if (!email || !email.trim()) throw new HttpError(400, 'Email is required')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new HttpError(400, 'Invalid email format')

  const validRole = ['EMPLOYEE', 'MANAGER', 'FREELANCER'].includes(role) ? role : 'EMPLOYEE'

  const existing = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
  if (existing) throw new HttpError(409, 'A user with this email already exists')

  const token = randomToken()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

  const invitation = await db.invitation.create({
    data: {
      email: email.toLowerCase().trim(),
      token,
      role: validRole,
      departmentId: departmentId || null,
      designationId: designationId || null,
      shiftId: shiftId || null,
      managerId: managerId || null,
      status: 'PENDING',
      createdBy: session.id,
      expiresAt,
    },
  })

  await audit('INVITE_CREATE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `Invited ${email} as ${validRole}`, 'INVITATION', invitation.id)

  const link = `${process.env.NEXTAUTH_URL || 'http://localhost:4000'}/invite/${token}`

  return NextResponse.json({
    invitation: {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      createdAt: invitation.createdAt,
    },
    link,
  }, { status: 201 })
})
