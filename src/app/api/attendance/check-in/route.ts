import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { todayKey, calcStatus, calcWorkHours, calcLateMinutes, calcEarlyExitMinutes, calcOvertimeHours, type CalcInput } from '@/lib/attendance'
import { getConfig } from '@/lib/config'
import { audit, clientIp, parseUserAgent } from '@/lib/audit'
import { notify } from '@/lib/notify'

export const POST = apiHandler(async (req) => {
  const session = await requireUser()
  const body = await req.json().catch(() => ({}))
  const { selfie, lat, lng, accuracy, mode } = body
  if (!selfie || typeof selfie !== 'string') throw new HttpError(400, 'Selfie is required to check in')
  if (!selfie.startsWith('data:image/')) throw new HttpError(400, 'Invalid selfie data')
  if (mode && mode !== 'SELFIE' && mode !== 'WFH') throw new HttpError(400, 'Invalid mode')

  const cfg = await getConfig()
  if (cfg.geolocationRequired && (lat == null || lng == null)) {
    throw new HttpError(400, 'Geolocation is required by company policy')
  }

  const key = todayKey()
  const now = new Date().toISOString()
  const ip = clientIp(req)
  const { browser, device } = parseUserAgent(req.headers.get('user-agent'))

  const existing = await db.attendance.findUnique({ where: { userId_date: { userId: session.id, date: key } } })
  if (existing && existing.checkIn) throw new HttpError(409, 'You have already checked in today')

  const calcInput: CalcInput = {
    officeStart: cfg.officeStart, officeEnd: cfg.officeEnd,
    lateThresholdMin: cfg.lateThresholdMin, halfDayHours: cfg.halfDayHours,
    fullDayHours: cfg.fullDayHours, overtimeAfterHours: cfg.overtimeAfterHours,
  }
  const status = mode === 'WFH' ? 'WFH' : calcStatus(now, null, calcInput)
  const lateMinutes = calcLateMinutes(now, calcInput)

  const record = await db.attendance.upsert({
    where: { userId_date: { userId: session.id, date: key } },
    create: {
      userId: session.id, date: key, checkIn: now, selfieIn: selfie, status, source: 'SELFIE',
      inLat: lat ?? null, inLng: lng ?? null, inAccuracy: accuracy ?? null, inIp: ip, inBrowser: browser, inDevice: device,
      lateMinutes,
    },
    update: {
      checkIn: now, selfieIn: selfie, status, source: 'SELFIE',
      inLat: lat ?? null, inLng: lng ?? null, inAccuracy: accuracy ?? null, inIp: ip, inBrowser: browser, inDevice: device,
      lateMinutes,
    },
  })

  await audit('CHECK_IN', { actorId: session.id, actorName: session.name, ip }, `${key} ${formatTime(now)} lat=${lat ?? 'n/a'}`, 'ATTENDANCE', record.id)
  await notify(session.id, 'Checked in successfully', `You checked in at ${formatTime(now)}${lateMinutes > 0 ? ` (${lateMinutes}m late)` : ''}.`, 'ATTENDANCE')
  if (lateMinutes > 0) {
    const admins = await db.user.findMany({ where: { role: 'ADMIN', active: true, deletedAt: null }, select: { id: true } })
    for (const a of admins) await notify(a.id, 'Late arrival', `${session.name} checked in late by ${lateMinutes}m`, 'ATTENDANCE')
  }
  return NextResponse.json({ record })
})

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
}
