import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async (req) => {
  await requireUser(req)
  const items = await db.designation.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { members: true } } } })
  return NextResponse.json({ designations: items })
})

export const POST = apiHandler(async (req) => {
  await requireAdmin(req)
  const { name } = await req.json().catch(() => ({}))
  if (!name) throw new HttpError(400, 'Designation name is required')
  const exists = await db.designation.findUnique({ where: { name } })
  if (exists) throw new HttpError(409, 'Designation already exists')
  const item = await db.designation.create({ data: { name } })
  return NextResponse.json({ designation: item }, { status: 201 })
})
