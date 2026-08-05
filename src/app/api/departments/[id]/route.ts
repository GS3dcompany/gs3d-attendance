import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const PATCH = apiHandler(async (req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  const { name, code, active, managerId } = await req.json().catch(() => ({}))
  const dept = await db.department.findUnique({ where: { id } })
  if (!dept) throw new HttpError(404, 'Department not found')
  await db.department.update({ where: { id }, data: { ...(name ? { name } : {}), ...(code !== undefined ? { code } : {}), ...(typeof active === 'boolean' ? { active } : {}), ...(managerId !== undefined ? { managerId: managerId || null } : {}) } })
  return NextResponse.json({ ok: true })
})

export const DELETE = apiHandler(async (_req, { params }) => {
  await requireAdmin(req)
  const { id } = await params
  const count = await db.user.count({ where: { departmentId: id } })
  if (count > 0) throw new HttpError(400, `Cannot delete: ${count} member(s) are assigned to this department`)
  await db.department.delete({ where: { id } })
  return NextResponse.json({ ok: true })
})
