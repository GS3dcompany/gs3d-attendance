import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const DELETE = apiHandler(async (_req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  const count = await db.user.count({ where: { designationId: id } })
  if (count > 0) throw new HttpError(400, `Cannot delete: ${count} member(s) have this designation`)
  await db.designation.delete({ where: { id } })
  return NextResponse.json({ ok: true })
})
