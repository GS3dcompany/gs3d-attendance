import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

// GET soft-deleted members and attendance (admin recycle bin)
export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') || 'all'
  const result: { members?: any[]; attendance?: any[] } = {}
  if (type === 'all' || type === 'members') {
    result.members = await db.user.findMany({
      where: { deletedAt: { not: null } },
      select: {
        id: true, name: true, email: true, role: true, employeeId: true, phone: true,
        departmentId: true, designationId: true, active: true, deletedAt: true,
        department: { select: { name: true } },
        designation: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    })
  }
  if (type === 'all' || type === 'attendance') {
    result.attendance = await db.attendance.findMany({
      where: { deletedAt: { not: null } },
      include: { user: { select: { name: true, employeeId: true } } },
      orderBy: { deletedAt: 'desc' },
      take: 100,
    })
  }
  return NextResponse.json(result)
})

// Restore a soft-deleted record: { type: 'member'|'attendance', id }
export const POST = apiHandler(async (req) => {
  const session = await requireAdmin(req)
  const { type, id, action } = await req.json().catch(() => ({}))
  if (action === 'restore') {
    if (type === 'member') {
      // Reactivate the user and clear the soft-delete timestamp
      await db.user.update({ where: { id }, data: { deletedAt: null, active: true } })
      await audit('MEMBER_RESTORE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, id, 'USER', id)
    } else if (type === 'attendance') {
      await db.attendance.update({ where: { id }, data: { deletedAt: null } })
      await audit('ATTENDANCE_RESTORE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, id, 'ATTENDANCE', id)
    } else throw new HttpError(400, 'Invalid type')
    return NextResponse.json({ ok: true })
  }
  if (action === 'purge') {
    // Permanent delete (admin only)
    if (type === 'member') {
      await db.user.delete({ where: { id } })
      await audit('MEMBER_PURGE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, id, 'USER', id)
    } else if (type === 'attendance') {
      await db.attendance.delete({ where: { id } })
      await audit('ATTENDANCE_PURGE', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, id, 'ATTENDANCE', id)
    } else throw new HttpError(400, 'Invalid type')
    return NextResponse.json({ ok: true })
  }
  throw new HttpError(400, 'Unknown action')
})
