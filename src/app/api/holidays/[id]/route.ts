import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const DELETE = apiHandler(async (_req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  await db.holiday.delete({ where: { id } })
  return NextResponse.json({ ok: true })
})

export const PATCH = apiHandler(async (req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  const { name, date, type } = await req.json().catch(() => ({}))
  const item = await db.holiday.findUnique({ where: { id } })
  if (!item) throw new HttpError(404, 'Holiday not found')
  await db.holiday.update({ where: { id }, data: { ...(name ? { name } : {}), ...(date ? { date } : {}), ...(type ? { type } : {}) } })
  return NextResponse.json({ ok: true })
})
