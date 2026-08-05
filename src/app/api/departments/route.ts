import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async (req) => {
  await requireUser(req)
  const departments = await db.department.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { members: true } } },
  })
  return NextResponse.json({ departments })
})

export const POST = apiHandler(async (req) => {
  await requireAdmin(req)
  const { name, code, managerId } = await req.json().catch(() => ({}))
  if (!name) throw new HttpError(400, 'Department name is required')
  const exists = await db.department.findUnique({ where: { name } })
  if (exists) throw new HttpError(409, 'Department already exists')
  const dept = await db.department.create({ data: { name, code: code || null, managerId: managerId || null } })
  return NextResponse.json({ department: dept }, { status: 201 })
})
