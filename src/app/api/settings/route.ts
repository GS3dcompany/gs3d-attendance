import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { getConfig, invalidateConfig } from '@/lib/config'

export const GET = apiHandler(async (req) => {
  await requireUser(req)
  const cfg = await getConfig()
  return NextResponse.json({ config: cfg })
})

export const PUT = apiHandler(async (req) => {
  await requireAdmin(req)
  const body = await req.json().catch(() => ({}))
  const cfg = await getConfig()
  const updated = await db.attendanceConfig.update({ where: { id: cfg.id }, data: {
    ...(body.officeStart ? { officeStart: body.officeStart } : {}),
    ...(body.officeEnd ? { officeEnd: body.officeEnd } : {}),
    ...(body.lateThresholdMin !== undefined ? { lateThresholdMin: Number(body.lateThresholdMin) } : {}),
    ...(body.halfDayHours !== undefined ? { halfDayHours: Number(body.halfDayHours) } : {}),
    ...(body.fullDayHours !== undefined ? { fullDayHours: Number(body.fullDayHours) } : {}),
    ...(body.overtimeAfterHours !== undefined ? { overtimeAfterHours: Number(body.overtimeAfterHours) } : {}),
    ...(body.workWeek ? { workWeek: body.workWeek } : {}),
    ...(typeof body.allowWfh === 'boolean' ? { allowWfh: body.allowWfh } : {}),
    ...(typeof body.geolocationRequired === 'boolean' ? { geolocationRequired: body.geolocationRequired } : {}),
    ...(typeof body.faceVerificationRequired === 'boolean' ? { faceVerificationRequired: body.faceVerificationRequired } : {}),
    ...(body.faceMatchThreshold !== undefined ? { faceMatchThreshold: Math.max(0, Math.min(100, Number(body.faceMatchThreshold))) } : {}),
  }})
  invalidateConfig()
  return NextResponse.json({ config: updated })
})
