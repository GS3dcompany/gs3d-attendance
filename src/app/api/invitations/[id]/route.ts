import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const DELETE = apiHandler(async (req, ctx) => {
  const session = await requireAdmin(req)
  const { id } = await ctx.params
  const invitation = await db.invitation.findUnique({ where: { id } })
  if (!invitation) throw new HttpError(404, 'Invitation not found')

  await db.invitation.delete({ where: { id } })
  await audit('INVITE_DELETE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `Deleted invitation for ${invitation.email}`, 'INVITATION', invitation.id)

  return NextResponse.json({ success: true })
})
