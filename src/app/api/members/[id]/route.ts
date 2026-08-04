import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const DELETE = apiHandler(async (_req, { params }) => {
  const session = await requireAdmin()
  const { id } = await params
  if (id === session.id) throw new HttpError(400, 'You cannot delete your own account')

  const user = await db.user.findUnique({ where: { id } })
  if (!user) throw new HttpError(404, 'Member not found')
  if (user.role === 'ADMIN') {
    const adminCount = await db.user.count({ where: { role: 'ADMIN', active: true } })
    if (adminCount <= 1) throw new HttpError(400, 'Cannot delete the last admin account')
  }

  await db.user.delete({ where: { id } })
  return NextResponse.json({ ok: true })
})

export const PATCH = apiHandler(async (req, { params }) => {
  await requireAdmin()
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const { active, department, phone, name } = body

  const user = await db.user.findUnique({ where: { id } })
  if (!user) throw new HttpError(404, 'Member not found')

  await db.user.update({
    where: { id },
    data: {
      ...(typeof name === 'string' ? { name } : {}),
      ...(typeof department === 'string' ? { department } : {}),
      ...(typeof phone === 'string' ? { phone } : {}),
      ...(typeof active === 'boolean' ? { active } : {}),
    },
  })
  return NextResponse.json({ ok: true })
})
