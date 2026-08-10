import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { apiHandler } from '@/lib/api'
import { HttpError } from '@/lib/auth'

export const GET = apiHandler(async (req) => {
  const url = new URL(req.url)
  const token = url.searchParams.get('token')
  if (!token) throw new HttpError(400, 'Token required')

  const invitation = await db.invitation.findUnique({
    where: { token },
    select: {
      id: true, email: true, role: true, status: true,
      departmentId: true, designationId: true, shiftId: true,
      managerId: true, expiresAt: true, acceptedAt: true,
      createdAt: true,
    },
  })

  if (!invitation) return NextResponse.json({ invitation: null })

  return NextResponse.json({ invitation })
})
