import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError, bumpSessionVersion } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

// Soft delete (move to recycle bin). Purge is via /api/recycle-bin.
export const DELETE = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  if (id === session.id) throw new HttpError(400, 'You cannot delete your own account')
  const user = await db.user.findUnique({ where: { id } })
  if (!user) throw new HttpError(404, 'Member not found')
  if (user.deletedAt) throw new HttpError(400, 'Member already in recycle bin')
  if (user.role === 'ADMIN') {
    const adminCount = await db.user.count({ where: { role: 'ADMIN', active: true, deletedAt: null } })
    if (adminCount <= 1) throw new HttpError(400, 'Cannot delete the last admin account')
  }
  await db.user.update({ where: { id }, data: { deletedAt: new Date(), active: false } })
  // Bump sessionVersion → immediately invalidate the deleted user's tokens
  await bumpSessionVersion(id)
  await audit('MEMBER_DELETE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${user.name} (${user.email})`, 'USER', id)
  return NextResponse.json({ ok: true })
})

export const PATCH = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const user = await db.user.findUnique({ where: { id } })
  if (!user) throw new HttpError(404, 'Member not found')

  // Whitelist the role field — only ADMIN/EMPLOYEE/MANAGER/FREELANCER allowed
  const newRole = typeof body.role === 'string' && ['ADMIN', 'EMPLOYEE', 'MANAGER', 'FREELANCER'].includes(body.role) ? body.role : undefined

  // Prevent admin from demoting/deactivating themselves (avoid lockout)
  if (id === session.id) {
    if (newRole && newRole !== user.role) {
      throw new HttpError(400, 'You cannot change your own role')
    }
    if (typeof body.active === 'boolean' && !body.active) {
      throw new HttpError(400, 'You cannot deactivate your own account')
    }
  }

  // Last-admin guard: prevent demoting/deactivating the last active admin
  if (user.role === 'ADMIN' && ((newRole && newRole !== 'ADMIN') || (typeof body.active === 'boolean' && !body.active))) {
    const adminCount = await db.user.count({ where: { role: 'ADMIN', active: true, deletedAt: null } })
    if (adminCount <= 1) throw new HttpError(400, 'Cannot demote or deactivate the last admin account')
  }

  await db.user.update({ where: { id }, data: {
    ...(typeof body.name === 'string' && body.name.trim() ? { name: body.name.trim() } : {}),
    ...(typeof body.departmentId === 'string' ? { departmentId: body.departmentId || null } : {}),
    ...(typeof body.designationId === 'string' ? { designationId: body.designationId || null } : {}),
    ...(typeof body.shiftId === 'string' ? { shiftId: body.shiftId || null } : {}),
    ...(typeof body.phone === 'string' ? { phone: body.phone } : {}),
    ...(typeof body.joiningDate === 'string' ? { joiningDate: body.joiningDate } : {}),
    ...(typeof body.emergencyContact === 'string' ? { emergencyContact: body.emergencyContact } : {}),
    ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
    ...(newRole ? { role: newRole } : {}),
    ...(typeof body.managerId === 'string' ? { managerId: body.managerId || null } : {}),
    ...(typeof body.employeeId === 'string' ? { employeeId: body.employeeId || null } : {}),
    ...(['MONTHLY', 'HOURLY', 'PROJECT'].includes(body.salaryType)
      ? { salaryType: (newRole || user.role) !== 'FREELANCER' && (body.salaryType === 'HOURLY' || body.salaryType === 'PROJECT') ? 'MONTHLY' : body.salaryType }
      : {}),
    ...(typeof body.baseSalary === 'number' && body.baseSalary >= 0 ? { baseSalary: body.baseSalary } : {}),
    ...(typeof body.projectRate === 'number' && body.projectRate >= 0 ? { projectRate: body.projectRate } : {}),
  }})
  // Bump sessionVersion if role or active status changed → invalidate existing tokens
  if (newRole || (typeof body.active === 'boolean' && body.active !== user.active)) {
    await bumpSessionVersion(id)
  }
  await audit('MEMBER_UPDATE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `${user.name}`, 'USER', id)
  return NextResponse.json({ ok: true })
})
